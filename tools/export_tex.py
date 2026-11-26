import asyncio, base64
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page()
        await pg.goto('http://localhost:8765/tex-export.html')
        await pg.wait_for_function("document.title==='done'", timeout=60000)
        tex = await pg.evaluate('window.__TEX')
        for k, v in tex.items():
            open(f'/home/claude/dotiva/render/tex/{k}.png','wb').write(base64.b64decode(v.split(',')[1]))
        print(len(tex), 'textures')
        await b.close()
asyncio.run(main())
