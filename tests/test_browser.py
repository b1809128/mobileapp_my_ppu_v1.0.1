from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    
    errors = []
    
    page.on("console", lambda msg: errors.append(f"CONSOLE {msg.type}: {msg.text}") if msg.type in ['error', 'warning'] else None)
    page.on("pageerror", lambda err: errors.append(f"PAGE ERROR: {err}"))
    
    try:
        page.goto("http://127.0.0.1:5006/", wait_until="networkidle", timeout=5000)
    except Exception as e:
        errors.append(f"GOTO ERROR: {e}")
        
    for e in errors:
        print(e)
        
    browser.close()
