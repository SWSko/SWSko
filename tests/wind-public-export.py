"""Public wind exports must work without a visitor session. Run with python3."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect

OUTPUT = Path("/tmp/browser/public-wind-export")


async def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for viewport in [{"width": 1280, "height": 1800}, {"width": 375, "height": 651}]:
            context = await browser.new_context(viewport=viewport, accept_downloads=True)
            page = await context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            for country in ["SK", "CZ", "AT", "HU", "PL"]:
                path = "/vietor" if country == "SK" else f"/{country.lower()}/vietor"
                await page.goto(f"http://localhost:8080{path}")
                label = "Obrázok: nárazy za poslednú hodinu" if country == "SK" else "Stiahnuť obrázok"
                button = page.get_by_role("button", name=label, exact=True)
                await expect(button).to_be_visible(timeout=60000)
                if country == "SK":
                    await expect(page.get_by_role("button", name="Obrázok: denné maximá", exact=True)).to_be_enabled(timeout=60000)
                await button.scroll_into_view_if_needed()
                await page.screenshot(path=str(OUTPUT / f"{country}-{viewport['width']}-buttons.png"))
                await button.click()
                dialog = page.get_by_role("dialog")
                await expect(dialog.get_by_role("img")).to_be_visible(timeout=120000)
                for name in ["Facebook 1200 × 1200", "IG Story 1080 × 1920"]:
                    async with page.expect_download(timeout=120000) as pending:
                        await dialog.get_by_role("button", name=name, exact=True).click()
                    download = await pending.value
                    assert await download.failure() is None
                    await download.save_as(OUTPUT / f"{country}-{viewport['width']}-{download.suggested_filename}")
                print(f"Public {country} exports passed at {viewport['width']}px")
            assert not errors, errors
            await context.close()
        await browser.close()


asyncio.run(main())