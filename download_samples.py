import urllib.request
import ssl
import os

# Bypass ssl verification if needed
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

os.makedirs('sample_images', exist_ok=True)

headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

images = [
    ('sample_images/1_Melanoma.jpg', 'https://upload.wikimedia.org/wikipedia/commons/6/6c/Melanoma.jpg'),
    ('sample_images/2_Melanoma_Arm.jpg', 'https://upload.wikimedia.org/wikipedia/commons/e/e0/Melanoma_of_the_left_arm.jpg'),
    ('sample_images/3_Normal_Mole.jpg', 'https://upload.wikimedia.org/wikipedia/commons/c/cd/Melanocytic_nevus_%28mole%29.jpg')
]

for file_name, url in images:
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, context=ctx) as response, open(file_name, 'wb') as out_file:
            out_file.write(response.read())
        print(f'Successfully downloaded {file_name}')
    except Exception as e:
        print(f'Failed to download {file_name}: {e}')
