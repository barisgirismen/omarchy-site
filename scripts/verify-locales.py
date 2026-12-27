#!/usr/bin/env python3
"""Check observable metadata, links and news feeds in built country editions."""
import json
import sys
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.root = {}
        self.meta = {}
        self.links = []
        self.anchors = []
        self.footer_languages = []
        self.footer_links = {}
        self.footer_popover = None
        self.in_footer = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'html':
            self.root = attrs
        elif tag == 'meta':
            self.meta[attrs.get('property', attrs.get('name'))] = attrs.get('content')
        elif tag == 'link':
            self.links.append(attrs)
        elif tag == 'footer':
            self.in_footer = True
        elif tag == 'button' and self.in_footer and 'data-footer-language' in attrs:
            self.footer_languages.append(attrs)
        elif tag == 'nav' and self.in_footer and 'popover' in attrs:
            self.footer_popover = attrs.get('id')
        elif tag == 'a':
            self.anchors.append(attrs.get('href', ''))
            if self.in_footer and 'hreflang' in attrs:
                self.footer_links[attrs['hreflang']] = attrs.get('href')

    def handle_endtag(self, tag):
        if tag == 'footer':
            self.in_footer = False


def check(condition, *context):
    """A failed check names the edition, page and what was expected."""
    if not condition:
        raise AssertionError(' | '.join(str(part) for part in context))


registry = json.loads(Path('src/i18n/locales.json').read_text())
published = {code: locale for code, locale in registry.items() if not locale.get('draft')}
posts = json.loads(Path('src/data/news-posts.json').read_text())
ported = json.loads(Path('src/data/pages.json').read_text())
paths = ['/', '/news/', '/themes/'] + [f'/{path}/' for path in ported]
paths += [post['path'] for post in posts]
# Drafts are verified only by name: nothing deploys them until published.
codes = sys.argv[1:] or [code for code in published if code != 'en']
for code in codes:
    check(code in registry, code, 'not in src/i18n/locales.json')
    locale = registry[code]
    domain = locale['domain']
    # An edition links to every published one, and a draft to itself as well.
    reachable = dict(published, **{code: locale})
    output = Path('dist/client' if code == 'en' else f'dist/{code}')
    check(output.is_dir(), code, f'{output} is not built; run npm run build:locale -- {code}')
    check((output / 'CNAME').read_text().strip() == urlsplit(domain).hostname, code, 'CNAME')
    for path in paths:
        page = Page((output / path.strip('/') / 'index.html').read_text())
        check(page.root.get('lang') == code, code, path, 'lang', page.root.get('lang'))
        check(page.root.get('dir') == locale.get('direction', 'ltr'), code, path, 'dir', page.root.get('dir'))
        canonical = [link.get('href') for link in page.links if link.get('rel') == 'canonical']
        check(canonical == [domain + path], code, path, 'canonical', canonical)
        check(any(
            link.get('rel') == 'alternate'
            and link.get('type') == 'application/rss+xml'
            and link.get('href') == domain + '/news/rss.xml'
            for link in page.links
        ), code, path, 'rss autodiscovery')
        check(page.meta.get('og:url') == domain + path, code, path, 'og:url', page.meta.get('og:url'))
        check(page.meta.get('og:locale') == locale['ogLocale'], code, path, 'og:locale', page.meta.get('og:locale'))
        alternates = {link.get('hreflang'): link.get('href') for link in page.links if link.get('rel') == 'alternate' and link.get('hreflang')}
        for other, destination in reachable.items():
            check(alternates.get(other) == destination['domain'] + path, code, path, 'alternate', other, alternates.get(other))
        for other in set(alternates) - set(reachable) - {'x-default'}:
            check(False, code, path, 'alternate to an edition this one must not link', other)
        # Before hydration the native menu must reach the same editions.
        check(page.footer_links == {other: entry['domain'] + path for other, entry in reachable.items()},
              code, path, 'footer language links')
        check(len(page.footer_languages) == 1, code, path, 'expected one footer language selector')
        trigger = page.footer_languages[0]
        check(page.footer_popover and trigger.get('popovertarget') == page.footer_popover, code, path, 'footer language menu')
        check(trigger['data-footer-language'] == code, code, path, 'footer language')
        check(locale['name'] in trigger.get('aria-label', ''), code, path, 'footer language label')
        if not locale['manual']:
            check(not any(href == '/manual' or href.startswith(('/manual/', '/manual#', '/manual?')) for href in page.anchors), code, path, 'local manual link')
    feed = ET.parse(output / 'news/rss.xml').getroot().find('channel')
    check(feed is not None and feed.findtext('link', '').rstrip('/') == domain + '/news', code, 'RSS channel')
    items = feed.findall('item')
    check(len(items) == len(posts), code, 'RSS count', len(items), len(posts))
    for item, post in zip(items, posts):
        check(item.findtext('link', '').rstrip('/') == (domain + post['path']).rstrip('/'), code, 'RSS link', item.findtext('link'))
        check(parsedate_to_datetime(item.findtext('pubDate')) == datetime.fromisoformat(post['date']), code, 'RSS date', post['path'])
    print(f'{code}: {len(paths)} pages and {len(items)} RSS articles verified')
