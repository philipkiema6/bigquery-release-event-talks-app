import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Fetch XML from URL with User-Agent
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
        
        # Parse XML
        root = ET.fromstring(xml_data)
        
        # Atom namespaces
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        feed_title = root.find('atom:title', ns).text if root.find('atom:title', ns) is not None else "BigQuery Release Notes"
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns).text if entry.find('atom:title', ns) is not None else ""
            updated = entry.find('atom:updated', ns).text if entry.find('atom:updated', ns) is not None else ""
            
            link_el = entry.find("atom:link[@rel='alternate']", ns)
            link = link_el.attrib.get('href') if link_el is not None else ""
            
            content_el = entry.find('atom:content', ns)
            raw_content = content_el.text or "" if content_el is not None else ""
            
            # Split items using <h3>(.*?)</h3>
            # The XML structure has <h3>TYPE</h3> followed by HTML description paragraphs.
            items = []
            if raw_content:
                chunks = re.split(r'<h3>(.*?)</h3>', raw_content)
                if len(chunks) > 1:
                    for i in range(1, len(chunks), 2):
                        item_type = chunks[i].strip()
                        item_desc = chunks[i+1].strip() if i+1 < len(chunks) else ""
                        items.append({
                            'type': item_type,
                            'description': item_desc
                        })
                else:
                    items.append({
                        'type': 'General',
                        'description': raw_content
                    })
            
            entries.append({
                'date': title,
                'updated': updated,
                'link': link,
                'items': items
            })
            
        return {
            'status': 'success',
            'title': feed_title,
            'entries': entries
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': str(e)
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    data = fetch_and_parse_feed()
    return jsonify(data)

if __name__ == '__main__':
    # Running on port 5000
    app.run(debug=True, host='127.0.0.1', port=5000)
