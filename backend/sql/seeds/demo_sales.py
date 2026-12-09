"""
Seed script: creates a demo_sales.csv in the uploads directory.
Run once on startup via management command or docker entrypoint.
"""
from __future__ import annotations

import csv
import os
from pathlib import Path
from random import choice, randint, uniform
from datetime import date, timedelta

UPLOAD_DIR = Path(os.getenv("QUERYMIND_UPLOAD_DIR", "/tmp/querymind_uploads"))

PRODUCTS = [
    ("Laptop Pro 15", "Electronics", 1299.99),
    ("Wireless Headphones", "Electronics", 199.99),
    ("Ergonomic Chair", "Furniture", 449.99),
    ("Standing Desk", "Furniture", 599.99),
    ("Coffee Maker", "Appliances", 89.99),
    ("Mechanical Keyboard", "Electronics", 149.99),
    ("Monitor 4K", "Electronics", 349.99),
    ("Webcam HD", "Electronics", 79.99),
    ("Notebook Set", "Stationery", 24.99),
    ("Mouse Pad XL", "Accessories", 29.99),
]

REGIONS = ["North", "South", "East", "West", "Central"]
SALES_REPS = ["Alice Johnson", "Bob Smith", "Carol White", "David Brown", "Emma Davis",
              "Frank Wilson", "Grace Lee", "Henry Martinez"]


def generate_demo_sales_csv(output_path: Path, num_rows: int = 500) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    start_date = date(2023, 1, 1)

    with open(output_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow([
            "order_id", "order_date", "product_name", "category",
            "unit_price", "quantity", "total_revenue", "region",
            "sales_rep", "customer_segment"
        ])
        for i in range(1, num_rows + 1):
            product, category, price = choice(PRODUCTS)
            qty = randint(1, 20)
            days_offset = randint(0, 729)  # ~2 years of data
            order_date = start_date + timedelta(days=days_offset)
            discount = choice([0, 0, 0, 0.05, 0.10, 0.15])
            revenue = round(price * qty * (1 - discount), 2)
            segment = choice(["Enterprise", "SMB", "Consumer", "Government"])
            writer.writerow([
                f"ORD-{i:05d}",
                order_date.isoformat(),
                product,
                category,
                price,
                qty,
                revenue,
                choice(REGIONS),
                choice(SALES_REPS),
                segment,
            ])

    print(f"Generated {num_rows} rows → {output_path}")


if __name__ == "__main__":
    generate_demo_sales_csv(UPLOAD_DIR / "demo_sales.csv")
