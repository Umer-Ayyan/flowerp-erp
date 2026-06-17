"""
Run this ONCE to generate all cryptographic keys for production.
Copy the output to Render environment variables.

Usage: python scripts/generate_keys.py
"""
import base64
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization
from cryptography.fernet import Fernet

print("\n" + "="*60)
print("FlowERP — Cryptographic Key Generator")
print("="*60)

# 1. RSA Key Pair for RS256 JWT
private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
private_pem = private_key.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption(),
)
public_pem = private_key.public_key().public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo,
)
private_b64 = base64.b64encode(private_pem).decode()
public_b64 = base64.b64encode(public_pem).decode()

print("\n📋 Copy these to Render → Environment Variables:\n")
print(f"JWT_PRIVATE_KEY={private_b64}")
print(f"\nJWT_PUBLIC_KEY={public_b64}")

# 2. Fernet key for field encryption
fernet_key = Fernet.generate_key().decode()
print(f"\nFIELD_ENCRYPTION_KEY={fernet_key}")

print("\n" + "="*60)
print("⚠️  IMPORTANT: Save these keys securely.")
print("   If you lose them, encrypted data cannot be recovered.")
print("   Never commit these to git.")
print("="*60 + "\n")
