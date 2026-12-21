"""Check the two localized Google TV routes, store identity and discovery links."""
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from urllib.parse import urljoin, urlparse

root = Path(__file__).resolve().parents[1]
site = 'https://auratv.mesikalabs.com/'
urls = {tag.text for tag in ET.parse(root / 'sitemap.xml').iter() if tag.tag.endswith('}loc')}
routes = {'en':'google-tv/', 'he':'he/google-tv/'}
for lang, route in routes.items():
    text = (root / route / 'index.html').read_text()
    assert site + route in urls and f'rel="canonical" href="{site}{route}"' in text
    # Localized navigation can contain Hebrew links on the English page.
    document = re.search(r'<html\b[^>]*>', text).group()
    direction = 'rtl' if lang == 'he' else 'ltr'
    assert f'lang="{lang}"' in document and f'dir="{direction}"' in document
    assert 'Aura TV: IPTV Player' in text and 'Eliran Mesika' in text
    assert 'https://play.google.com/store/apps/details?id=com.aura.tv"' in text
    for other, target in routes.items():
        assert f'hreflang="{other}" href="{site}{target}"' in text
    for link in re.findall(r'(?:src|href)="([^"]+)"', text):
        url = urlparse(urljoin(site + route, link))
        if url.hostname == 'auratv.mesikalabs.com':
            assert (root / url.path.lstrip('/')).exists(), url.path
    assert '/privacy/#phone-setup' in text
    for label in (('הזנה מהטלפון', 'אישור וייבוא', 'דחייה', 'חיבור מחדש') if lang == 'he' else ('Use phone', 'Approve and import', 'Decline', 'Reconnect')):
        assert label in text
privacy = (root / 'privacy/index.html').read_text()
assert 'id="phone-setup"' in privacy and '/privacy/#phone-setup' in (root / 'support/index.html').read_text()
for term in ('five minutes', 'two minutes', 'IP address', 'hashed access tokens', 'private key', 'camera access', 'fingerprint of the encrypted submission'):
    assert term in privacy
assert '<strong>Reconnect</strong>' in (root / 'support/index.html').read_text()
assert 'Optional camera or QR data' not in privacy
for name in ('index.html', 'support/index.html'):
    html = (root / name).read_text()
    for target in routes.values():
        assert f'href="/{target}"' in html
home = (root / 'index.html').read_text()
data = [json.loads(s) for s in re.findall(r'<script type="application/ld\+json">(.*?)</script>', home, re.S)]
assert {'WebSite', 'SoftwareApplication'} <= {d['@type'] for d in data}
assert all(d['name'] == 'Aura TV' for d in data if d['@type'] in ('WebSite', 'SoftwareApplication'))
print('Both TV guides, publisher, store destination, local links, schema and sitemap passed.')
