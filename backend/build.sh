#!/bin/bash
set -e

pip install --upgrade pip

# Install pydantic-core pre-built wheel (avoids Rust compilation)
pip install "pydantic-core==2.20.1" --only-binary=:all:
pip install "pydantic==2.8.2" --only-binary=:all:

# Install rest of requirements
pip install -r requirements.txt

# Run DB migrations before app starts
echo "==> Running DB migrations..."
python migrate.py
echo "==> Migrations done"
