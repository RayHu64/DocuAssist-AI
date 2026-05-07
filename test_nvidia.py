import requests
import os

invoke_url = "https://integrate.api.nvidia.com/v1/chat/completions"
api_key = os.getenv("NVIDIA_API_KEY")

if not api_key:
    raise RuntimeError("Set NVIDIA_API_KEY in your environment before running this test.")

headers = {
    "Authorization": f"Bearer {api_key}",
    "Accept": "application/json",
}

payload = {
    "model": "meta/llama-4-maverick-17b-128e-instruct",
    "messages": [
        {"role": "user", "content": "Say hello from NVIDIA API."}
    ],
    "max_tokens": 128,
    "temperature": 0.5,
    "stream": False,
}

print("Sending request to:", invoke_url)
resp = requests.post(invoke_url, headers=headers, json=payload, timeout=30)
print("status:", resp.status_code)
print("body:", resp.text[:500])
