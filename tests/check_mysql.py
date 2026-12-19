"""Check the sample database. Mutating tests use transactions and roll back."""
import argparse
import getpass
import sys
import unittest
from pathlib import Path
import mysql.connector

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from refresh import library

class CartScopeTests(unittest.TestCase):
    def setUp(self):
        self.db=connection
        self.cur=self.db.cursor(buffered=True)

    def tearDown(self):
        self.db.rollback()
        self.cur.close()

    def row(self,query):
        self.cur.execute(query)
        return self.cur.fetchone()

    def scalar(self,query):
        return self.row(query)[0]

    def blocked(self,query,code):
        with self.assertRaises(mysql.connector.Error) as caught:
            self.cur.execute(query)
        self.assertEqual(caught.exception.errno,code)

    def test_01_table_counts(self):
        expected=dict(customers=3600,products=80,orders=17637,order_items=34947,payments=17637,reviews=8797)
        for table,n in expected.items():
            self.assertEqual(self.scalar('SELECT COUNT(*) FROM '+table),n)

    def test_02_payment_reconciliation(self):
        self.assertEqual(self.scalar("""SELECT COUNT(*) FROM orders o
          LEFT JOIN payments p ON p.order_id=o.order_id
          LEFT JOIN (SELECT order_id,SUM(line_total) AS total FROM order_items GROUP BY order_id) b
          ON b.order_id=o.order_id WHERE b.total IS NULL OR p.amount IS NULL OR p.amount<>b.total"""),0)

    def test_03_matching_states(self):
        self.assertEqual(self.scalar("""SELECT COUNT(*) FROM orders o JOIN payments p USING(order_id)
          WHERE p.state<>CASE o.status WHEN 'Delivered' THEN 'Captured' WHEN 'Returned' THEN 'Refunded'
          WHEN 'Cancelled' THEN 'Failed' ELSE 'Authorized' END"""),0)

    def test_04_no_double_counting(self):
        for view,col in [('v_sales','revenue'),('v_lines','revenue'),('v_monthly','revenue'),
                         ('v_products','revenue'),('v_customers','lifetime_spend')]:
            self.assertEqual(self.scalar(f'SELECT SUM({col}) FROM {view}'),50397574)
        self.assertEqual(self.scalar('SELECT COUNT(*) FROM v_sales'),15617)

    def test_05_default_dashboard(self):
        self.assertEqual(self.row("""SELECT COUNT(*),COUNT(DISTINCT customer_id),ROUND(AVG(revenue))
          FROM v_sales WHERE ordered_at>='2025-12-01'"""),(8927,2897,3229))

    def test_06_join_and_review_dates(self):
        self.assertEqual(self.scalar("""SELECT COUNT(*) FROM orders o JOIN customers c USING(customer_id)
          WHERE DATE(o.ordered_at)<c.joined_on"""),0)
        self.assertEqual(self.scalar("""SELECT COUNT(*) FROM reviews r JOIN orders o USING(order_id)
          WHERE r.reviewed_on<DATE(o.ordered_at) OR o.status<>'Delivered'"""),0)

    def test_07_duplicate_payment(self):
        self.blocked("INSERT INTO payments VALUES (999999,1,'Card','Captured',100)",1062)

    def test_08_missing_customer(self):
        self.blocked("INSERT INTO orders VALUES (999999,999999,NOW(),'Website','Processing')",1452)

    def test_09_bad_discount(self):
        self.blocked('UPDATE order_items SET unit_discount=unit_price+1 WHERE order_id=1',3819)

    def test_10_invalid_rating(self):
        self.blocked('UPDATE reviews SET rating=6 WHERE review_id=1',3819)

    def test_11_review_trigger(self):
        self.blocked("""INSERT INTO reviews SELECT 999999,i.order_id,i.product_id,5,'2026-12-01'
          FROM order_items i JOIN orders o ON o.order_id=i.order_id
          WHERE o.status='Cancelled' LIMIT 1""",1644)

    def test_12_audit_trigger(self):
        oid=self.scalar("SELECT MIN(order_id) FROM orders WHERE status='Processing'")
        self.cur.execute("UPDATE orders SET status='Cancelled' WHERE order_id=%s",(oid,))
        sql=f"SELECT COUNT(*) FROM order_status_log WHERE order_id={oid} AND previous_status='Processing' AND new_status='Cancelled'"
        self.assertEqual(self.scalar(sql),1)
        self.db.rollback()
        self.assertEqual(self.scalar(sql),0)

    def test_13_date_procedure(self):
        self.cur.execute("CALL sales_between('2026-09-01','2026-12-01')")
        rows=self.cur.fetchall()
        while self.cur.nextset():
            self.cur.fetchall()
        self.assertEqual(sum(r[3] for r in rows),8454010)

    def test_14_invalid_range(self):
        self.blocked("CALL sales_between('2026-12-01','2026-11-01')",1644)

    def test_15_customer_procedure(self):
        self.cur.execute("CALL customer_report(3304)")
        customer=self.cur.fetchall()[0]
        self.cur.nextset()
        purchases=self.cur.fetchall()
        while self.cur.nextset():
            self.cur.fetchall()
        self.assertEqual(customer[-2],len(purchases))
        self.assertEqual(customer[-1],sum(r[-1] for r in purchases))

    def test_16_full_library(self):
        queries=list(library())
        self.assertEqual([int(q['id']) for q in queries],list(range(1,56)))
        for query in queries:
            with self.subTest(number=query['id']):
                self.cur.execute(query['sql'])
                self.assertTrue(self.cur.fetchall())

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--user',default='root')
    parser.add_argument('--port',type=int,default=3306)
    parser.add_argument('--no-password',action='store_true')
    args=parser.parse_args()
    connection=mysql.connector.connect(host='127.0.0.1',user=args.user,port=args.port,
                   password='' if args.no_password else getpass.getpass('MySQL password: '),
                   database='cartscope_demo',autocommit=False)
    try:
        unittest.main(argv=['check_mysql.py'],verbosity=2)
    finally:
        connection.close()
