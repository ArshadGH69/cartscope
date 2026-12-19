"""Read MySQL in one consistent snapshot, then build a portable interactive dashboard."""
import argparse
import base64
from datetime import date
from decimal import Decimal
import getpass
import json
from pathlib import Path
import re
import zlib

ROOT = Path(__file__).resolve().parents[1]
SQL = ROOT / 'sql'
WEB = ROOT / 'web'


def library():
    text = (SQL / '05_analysis.sql').read_text(encoding='utf8')
    chunks = re.split(r'^-- Q(\d+) \| ([^|]+?) \| (.*)$', text, flags=re.M)[1:]
    for n, group, title, query in zip(*[iter(chunks)] * 4):
        yield {'id': n, 'group': group, 'title': title, 'sql': query.strip()}


def json_value(value):
    if isinstance(value, Decimal):
        return int(value) if value == int(value) else float(value)
    if isinstance(value, date):
        return value.isoformat()
    raise TypeError(type(value))


def fetch(cursor):
    reports = []
    for item in library():
        try:
            cursor.execute(item['sql'])
            item['columns'] = list(cursor.column_names)
            item['rows'] = cursor.fetchall()
        except Exception:
            print('Query failed:',item['id'],item['title'])
            raise
        reports.append(item)
    assert len(reports) == 55
    cursor.execute('SELECT customer_id,display_name,city,region FROM customers ORDER BY customer_id')
    customers = cursor.fetchall()
    cursor.execute('SELECT product_id,product_name,category,unit_cost FROM products ORDER BY product_id')
    products = cursor.fetchall()
    cursor.execute("""SELECT l.order_id,DATE(l.ordered_at),l.customer_id,l.channel,
                            l.product_id,l.quantity,l.revenue,COALESCE(r.rating,0)
                      FROM v_lines l LEFT JOIN reviews r
                      ON r.order_id=l.order_id AND r.product_id=l.product_id
                      ORDER BY l.order_id,l.product_id""")
    orders = {}
    for oid, day, cid, channel, sku, qty, amount, rating in cursor:
        order = orders.setdefault(oid,[oid,day,cid,channel,[]])
        order[4].append([sku,qty,amount,rating])
    cursor.execute('SELECT COUNT(*),SUM(revenue) FROM v_sales')
    count, revenue = cursor.fetchone()
    if count != len(orders) or revenue != sum(x[2] for o in orders.values() for x in o[4]):
        raise ValueError('Order and product totals do not reconcile. Check payments and lines.')
    if reports[51]['rows'][0][-1] or reports[53]['rows'][0][-1]:
        raise ValueError('Payment or review integrity check failed.')
    print(f'{len(reports)} reports, {count} sales, INR {revenue}')
    return {'products':products, 'customers':customers,'orders':list(orders.values()), 'reports':reports}


def build():
    # Fonts, JS, styles and compressed query results stay inside the single HTML file.
    html = (WEB/'index.html').read_text(encoding='utf8')
    for marker, name in [('CSS','styles.css'), ('JS','app.js'), ('DATA','snapshot.b64')]:
        html = html.replace('@@'+marker+'@@', (WEB/name).read_text(encoding='utf8'))
    html = html.replace('@@FONT@@',base64.b64encode((WEB/'Inter.woff2').read_bytes()).decode())
    (ROOT/'docs').mkdir(exist_ok=True)
    (ROOT/'docs'/'index.html').write_text(html,encoding='utf8')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--user',default='root')
    ap.add_argument('--port',type=int,default=3306)
    ap.add_argument('--no-password',action='store_true',help='For an isolated local test instance only')
    ap.add_argument('--offline',action='store_true',help='Reuse the saved snapshot without MySQL')
    args = ap.parse_args()
    if not args.offline:
        import mysql.connector
        conn = mysql.connector.connect(host='127.0.0.1',user=args.user,port=args.port,
                 password='' if args.no_password else getpass.getpass('Local MySQL password: '),
                 database='cartscope_demo',charset='utf8mb4')
        try:
            conn.start_transaction(consistent_snapshot=True,readonly=True,isolation_level='REPEATABLE READ')
            with conn.cursor() as cursor:
                payload = fetch(cursor)
            raw = json.dumps(payload,default=json_value,ensure_ascii=False,separators=(',',':')).encode()
            (WEB/'snapshot.b64').write_bytes(base64.b64encode(zlib.compress(raw,9)))
        finally:
            conn.close()
    if (WEB/'index.html').exists():
        build()


if __name__ == '__main__':
    main()
