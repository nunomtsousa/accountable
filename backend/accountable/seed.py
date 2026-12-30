"""The seed command: `python -m accountable.seed [--empty]`."""

import argparse

from sqlalchemy import Engine

from accountable.config import get_settings
from accountable.crm import sample_data
from accountable.db import make_engine, metadata


def populate_sample_data(engine: Engine) -> None:
    """Fill a database that has just been created with the sample data."""
    with engine.begin() as conn:
        sample_data.populate(conn)


def reset(engine: Engine, empty: bool = False) -> None:
    """Drop and recreate every table, then fill it with the sample data (or leave it empty), in one transaction."""
    with engine.begin() as conn:
        metadata.drop_all(conn)
        metadata.create_all(conn)
        if not empty:
            sample_data.populate(conn)


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset the database to the sample data.")
    parser.add_argument("--empty", action="store_true", help="reset to an empty database instead")
    args = parser.parse_args()
    engine = make_engine(get_settings().db_path)
    reset(engine, empty=args.empty)
    engine.dispose()
    print("Database reset to " + ("an empty database." if args.empty else "the sample data."))


if __name__ == "__main__":
    main()
