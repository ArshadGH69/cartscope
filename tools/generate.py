"""Generate deterministic synthetic data, CSV tables and a Workbench-ready installer."""
import csv
import random
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
SQL = ROOT / 'sql'
R = random.Random(71423)
START, END = date(2024, 12, 1), date(2026, 12, 1)
CITIES = {
    'South': ['Bengaluru', 'Chennai', 'Hyderabad', 'Kochi'],
    'North': ['Delhi', 'Jaipur', 'Lucknow', 'Chandigarh'],
    'West': ['Mumbai', 'Pune', 'Ahmedabad', 'Surat'],
    'East': ['Kolkata', 'Patna', 'Bhubaneswar', 'Ranchi']
}
CATALOG = {
    'Electronics': (['Wireless Earbuds','USB-C Hub','Bluetooth Speaker','Smart Band','Power Bank','Desk Lamp','Webcam','Wireless Mouse'], [1699,1299,2199,1899,1199,999,1599,799]),
    'Fashion': (['Canvas Sneakers','Denim Jacket','Cotton Shirt','Everyday Backpack','Running Shoes','Crewneck T-shirt','Crossbody Bag','Linen Trousers'], [1499,1799,999,1399,1999,599,899,1199]),
    'Home': (['Cotton Bedsheet','Coffee Maker','Ceramic Mug Set','Table Lamp','Storage Basket','Throw Blanket','Wall Clock','Water Bottle'], [1199,1799,649,1099,799,1499,899,549]),
    'Sports': (['Yoga Mat','Training Gloves','Dumbbell Set','Gym Duffel','Resistance Bands','Skipping Rope','Cricket Bat','Foam Roller'], [899,749,1799,1149,799,449,1549,999]),
    'Beauty': (['Daily Sunscreen','Face Cleanser','Hydrating Serum','Hair Conditioner','Body Lotion','Night Cream','Travel Kit','Lip Balm Set'], [649,449,899,549,599,999,1149,449]),
}
COLUMNS = {
    'customers':'customer_id display_name email city region joined_on',
    'products':'product_id product_name category list_price unit_cost',
    'orders':'order_id customer_id ordered_at channel status',
    'order_items':'order_id product_id quantity unit_price unit_discount',
    'payments':'payment_id order_id method state amount',
    'reviews':'review_id order_id product_id rating reviewed_on'
}


def generate():
    tables = {k: [] for k in COLUMNS}
    for category, (names, prices) in CATALOG.items():
        for variant, factor in [('Core', 1), ('Plus', 1.35)]:
            for name, price in zip(names, prices):
                sku = len(tables['products']) + 1
                retail = round(price * factor)
                tables['products'].append((sku, name+' '+variant, category, retail, round(retail*R.uniform(.39, .73))))
    joined = []
    for uid in range(1, 3601):
        region = R.choices(list(CITIES), [35,24,25,16])[0]
        city = R.choices(CITIES[region], [40,28,19,13])[0]
        signup = START + timedelta(days=R.randint(-300,715))
        joined.append((signup,uid))
        tables['customers'].append((uid, f'Shopper {uid:04}', f'buyer{uid}@example.test', city,region,signup))
    joined.sort()
    current, ids, orders = 0, [], []
    for m in range(24):
        year, month = divmod(11+m,12)
        first = date(2024+year, month+1, 1)
        until = (first+timedelta(days=32)).replace(day=1)
        count = int((515 + m*18) * R.uniform(.87,1.09) * {10:1.25,11:1.19,8:1.12,2:.90}.get(month+1,1))
        for _ in range(count):
            orders.append(datetime.combine(first,datetime.min.time()) + timedelta(
                days=R.randrange((until-first).days), seconds=R.randrange(86400)))
    for oid, stamp in enumerate(sorted(orders), 1):
        day = stamp.date()
        while current<len(joined) and joined[current][0]<=day:
            cid=joined[current][1]
            ids.extend([cid]*R.choices([1,2,6],[65,28,7])[0])
            current+=1
        buyer = R.choice(ids)
        channel = R.choices(['Website','Mobile app','Marketplace'],[36,46,18])[0]
        status = R.choices(['Delivered','Returned','Cancelled'], [89,6,5])[0]
        if (END-day).days<=5 and R.random()<.36:
            status='Processing'
        tables['orders'].append((oid,buyer,stamp,channel,status))
        skus=set()
        n=R.choices([1,2,3,4],[40,31,20,9])[0]
        while len(skus)<n:
            category=R.choices(range(5),[26,25,21,15,13])[0]
            model=R.choices(range(8),[25,19,15,12,10,8,6,5])[0]
            skus.add(category*16+model+1+8*int(R.random()<.38))
        amount=0
        for sku in sorted(skus):
            price=tables['products'][sku-1][3]
            qty=R.choices([1,2,3],[81,15,4])[0]
            discount=round(price*R.choices([0,.05,.10,.15,.20],[45,16,21,11,7])[0])
            amount+=qty*(price-discount)
            tables['order_items'].append((oid,sku,qty,price,discount))
            when=day+timedelta(days=R.randint(3,21))
            if status=='Delivered' and when<END and R.random()<.29:
                score=R.choices([1,2,3,4,5],[2,4,12,33,49] if sku%7 else [6,14,25,30,25])[0]
                tables['reviews'].append((len(tables['reviews'])+1,oid,sku,score,when))
        state={'Delivered':'Captured','Cancelled':'Failed','Returned':'Refunded','Processing':'Authorized'}[status]
        method=R.choices(['UPI','Card','Cash on delivery','Net banking'],[47,29,14,10])[0]
        tables['payments'].append((oid,oid,method,state,amount))
    return tables


def literal(value):
    return str(value) if isinstance(value, int) else "'" + str(value).replace("'", "''") + "'"


def main():
    DATA.mkdir(exist_ok=True)
    tables=generate()
    with (SQL/'02_seed.sql').open('w',encoding='utf8') as seed:
        seed.write('-- Synthetic records only. Each batch uses one multi-row INSERT.\nSTART TRANSACTION;\n')
        for name, rows in tables.items():
            columns=COLUMNS[name].split()
            with (DATA/(name+'.csv')).open('w',encoding='utf8',newline='') as f:
                out=csv.writer(f)
                out.writerow(columns)
                out.writerows(rows)
            for i in range(0,len(rows),350):
                seed.write('INSERT INTO '+name+' ('+', '.join(columns)+') VALUES\n')
                seed.write(',\n'.join('('+','.join(map(literal,row))+')' for row in rows[i:i+350])+';\n')
            print(name, len(rows))
        seed.write('COMMIT;\n')
    pieces=['01_schema','02_seed','03_objects','04_indexes']
    (ROOT/'Install.sql').write_text('\n'.join((SQL/(file+'.sql')).read_text(encoding='utf8')
                                             for file in pieces), encoding='utf8')


if __name__=='__main__':
    main()
