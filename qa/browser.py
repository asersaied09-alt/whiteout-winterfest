"""Run from the repo with Python Playwright and a local Chromium executable."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def oracle(settings, a, b):
    source = """
      import {comparePlans} from './src/model.mjs';
      console.log(JSON.stringify(comparePlans(...JSON.parse(process.argv[1]))));
    """
    return json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", source, json.dumps([settings, a, b])], cwd=ROOT
    ))


def tab_to(page, selector):
    for _ in range(90):
        if page.locator(selector).evaluate("el => el === document.activeElement"):
            return
        page.keyboard.press("Tab")
    raise AssertionError(f"Tab order did not reach {selector}")


def check_hour(page, run, hour, district):
    frame = run["frames"][hour-1]
    row = frame["districts"][district]
    assert page.locator("#hour").inner_text() == f"Hour {hour}"
    cells = page.locator("#district-table td").all_text_contents()
    expected = [row["requested"]] * 2 + [
        row[s][k] for k in ["capacity","served","occupied","idle","unmet","departures","arrivals"] for s in ["a","b"]
    ]
    assert cells == list(map(str, expected))
    for side in ["a","b"]:
        seats = page.locator(f"#view-{side} .seats")
        assert seats.locator("i").count() == row[side]["capacity"]
        assert seats.locator(".visitor").count() == row[side]["arrivals"]
        assert seats.locator(".vacant").count() == row[side]["idle"]
    for side in ["a","b"]:
        count = sum(r[side]["served"] for r in frame["districts"])
        idle = sum(r[side]["idle"] for r in frame["districts"])
        assert page.locator(f"#view-{side} .served").inner_text() == f"{count} served · hour {hour}"
        assert page.locator(f"#view-{side} .idle").inner_text() == f"{idle} idle"


def suite(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_selector("#view-b .pin")
    run = oracle({}, [2,0,0], [1,0,1])
    check_hour(page, run, 3, 2)
    assert page.locator("#summary td").all_text_contents() == [
        "85 / 108","83 / 108","78.7%","76.9%","88.5%","86.5%","42.9%","66.7%","High Fell","Quay"
    ]
    assert page.locator("#at-a-glance td").all_text_contents() == ["85 / 108","83 / 108","42.9%","66.7%"]
    # Reach the form, cancel and district pins by tabbing from page load.
    tab_to(page, "#configure")
    page.keyboard.press("Enter")
    assert page.locator("[name=a0]").evaluate("el=>el===document.activeElement")
    tab_to(page, "#cancel")
    page.keyboard.press("Enter")
    assert page.locator("#settings").is_hidden()
    tab_to(page, "#view-a .pin:first-of-type")
    page.keyboard.press("Enter")
    check_hour(page, run, 3, 0)
    for d in range(3):
        page.locator("#district").select_option(str(d))
        page.locator("#seek").press("Home")
        for hour in range(1,7):
            if hour > 1:
                page.keyboard.press("ArrowRight")
            check_hour(page, run, hour, d)
    # Replay at the last frame, allow a real timer tick, then prove pause.
    page.locator("#play").press("Enter")
    page.wait_for_function("document.querySelector('#hour').textContent==='Hour 2'")
    page.locator("#play").press("Enter")
    page.wait_for_timeout(1600)
    check_hour(page, run, 2, 2)
    page.locator("#reset").press("Enter")
    check_hour(page, run, 1, 2)
    page.locator("#seek").press("ArrowRight")
    page.keyboard.press("ArrowRight")
    check_hour(page, run, 3, 2)
    page.locator("#configure").press("Enter")
    page.locator("[name=b1]").press("Home")
    page.locator("[name=severity]").select_option("2")
    page.locator("[name=demand]").fill("151")
    submit = page.locator("#settings button.primary")
    submit.press("Enter")
    assert page.locator("[name=demand]:invalid").count() == 1
    page.locator("[name=demand]").fill("125")
    submit.press("Enter")
    same = oracle({"severity":2,"demandPercent":125}, [2,0,0], [2,0,0])
    check_hour(page, same, 1, 2)
    assert page.locator("canvas").evaluate_all("c=>c[0].toDataURL()===c[1].toDataURL()")
    page.locator("#seek").press("End")
    check_hour(page, same, 6, 2)
    page.locator("#reset").press("Enter")
    check_hour(page, same, 1, 2)
    page.locator("#configure").press("Enter")
    page.locator("[name=demand]").fill("0")
    submit.press("Enter")
    assert page.locator("#summary td").all_text_contents().count("n/a") == 4
    page.locator("#configure").press("Enter")
    page.locator("#example").press("Enter")
    submit.press("Enter")
    check_hour(page, run, 1, 2)
    for width in [320,360,768,1280]:
        page.set_viewport_size({"width":width,"height":800})
        for panel in [False, True]:
            if panel:
                page.locator("#configure").press("Enter")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            if panel:
                page.locator("#cancel").press("Enter")
        if width <= 600:
            page.locator("#map-choice input[value=a]").check()
        pins = page.locator("#view-a .pin")
        for i in range(3):
            pins.nth(i).click()
            check_hour(page, run, 1, i)
    assert not errors, errors


def shared_suite(page):
    page.goto(URL)
    access = page.locator("input[value=local]")
    access.focus()
    page.keyboard.press("ArrowRight")
    run = oracle({"access":"shared"}, [2,0,0], [1,0,1])
    check_hour(page, run, 3, 2)
    assert page.locator("#summary td").all_text_contents() == [
        "85 / 108","87 / 108","78.7%","80.6%","88.5%","90.6%","42.9%","66.7%","High Fell","Quay"
    ]
    assert "no extra requests in A and 4 extra requests in B" in page.locator("#rule-effect").inner_text()
    assert "5/5 used" in page.locator("#view-b .pin").nth(2).inner_text()
    assert "1 visitor in" in page.locator("#view-b .pin").nth(2).inner_text()
    assert "1 trip out" in page.locator("#view-b .pin").nth(0).inner_text()
    scene = page.locator("#view-b canvas")
    pixels = scene.evaluate("c=>c.toDataURL()")
    page.keyboard.press("ArrowLeft")
    assert scene.evaluate("c=>c.toDataURL()") != pixels
    page.keyboard.press("ArrowRight")
    assert scene.evaluate("c=>c.toDataURL()") == pixels

    for d in range(3):
        page.locator("#district").select_option(str(d))
        page.locator("#seek").press("Home")
        for hour in range(1,7):
            if hour > 1:
                page.keyboard.press("ArrowRight")
            check_hour(page,run,hour,d)
            active = run["frames"][hour-1]["districts"][0]["b"]["departures"] == 1
            assert page.locator("#view-b .route-note").get_attribute("data-active") == str(active).lower()
    page.locator("#reset").press("Enter")
    check_hour(page,run,1,2)
    page.locator("#placements summary").press("Enter")
    expect(page.locator("#frontier tbody tr")).to_have_count(6)
    assert page.locator("#frontier td").all_text_contents().count("Yes") == 1
    page.locator("input[value=shared]").press("ArrowLeft")
    assert page.locator("#frontier td").all_text_contents().count("Yes") == 2
    page.locator("input[value=local]").press("ArrowRight")
    page.locator("#configure").press("Enter")
    page.locator("[name=a1]").select_option("2")
    page.locator("#settings button.primary").press("Enter")
    page.locator("#seek").press("ArrowRight")
    page.keyboard.press("ArrowRight")
    check_hour(page, oracle({"access":"shared"},[1,0,1],[1,0,1]),3,2)
    assert page.locator("canvas").evaluate_all("c=>c[0].toDataURL()===c[1].toDataURL()")
    assert "4 extra requests in A and 4 extra requests in B" in page.locator("#rule-effect").inner_text()
    for width in [320,390,1280]:
        page.set_viewport_size({"width":width,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for pin in page.locator(".pin").all():
            if width <= 600:
                side = pin.evaluate("el=>el.closest('article').id.slice(-1)")
                page.locator(f"#map-choice input[value={side}]").check()
            pin.click()
            assert pin.evaluate("""el=>{
                const box=el.getBoundingClientRect(), scene=el.parentElement.getBoundingClientRect();
                return box.top>=scene.top-1 && box.left>=scene.left && box.right<=scene.right;
            }""")
    page.locator("#configure").press("Enter")
    page.locator("[name=demand]").fill("0")
    page.locator("#settings button.primary").press("Enter")
    check_hour(page, oracle({"access":"shared","demandPercent":0},[1,0,1],[1,0,1]),1,2)
    assert page.locator("#frontier td").all_text_contents().count("n/a") == 12
    assert page.locator("#summary td").all_text_contents().count("n/a") == 4


def release_journey(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    summary = page.locator("#at-a-glance td")
    expect(summary).to_have_text(["85 / 108","83 / 108","42.9%","66.7%"])
    initial = page.locator("#intro-copy").inner_text()
    page.locator("#access input[value=local]").press("ArrowRight")
    expect(summary).to_have_text(["85 / 108","87 / 108","42.9%","66.7%"])
    page.locator("#quick-demand").select_option("150")
    expect(summary).to_have_text(["95 / 168","94 / 168","27.3%","42.9%"])
    expect(page.locator("#view-b .route-note")).to_contain_text("no spare seat")
    expect(page.locator("#rule-effect")).to_contain_text("3 extra requests in B")
    assert page.locator("#intro-copy").inner_text() == initial
    expect(page.locator("#hour")).to_have_text("Hour 3")
    # Change only a placement using the engine-derived frontier.
    page.locator("#placements summary").press("Enter")
    page.locator("#candidate").select_option(label="Quay × 2")
    page.locator("#use-b").press("Enter")
    expect(page.locator("#assignment")).to_contain_text("Plan B")
    expect(page.locator("#view-b h3")).to_have_text("Quay × 2")
    assert page.locator("#quick-demand").input_value() == "150"
    assert page.locator("#access input[value=shared]").is_checked()
    expect(page.locator("#hour")).to_have_text("Hour 3")
    page.locator("#configure").press("Enter")
    page.locator("[name=severity]").select_option("0")
    page.locator("[name=demand]").fill("37")
    page.locator("#settings button.primary").press("Enter")
    expect(page.locator("#configure")).to_be_focused()
    assert page.locator("#quick-demand").input_value() == "37"
    # Two or more allocations with the same coordinates remain individually reachable.
    point = page.locator("#plot button[data-indices*=\',\']").first
    expect(point).to_be_visible()
    point.press("Enter")
    first = page.locator("#candidate").input_value()
    point.press("Enter")
    assert page.locator("#candidate").input_value() != first
    page.locator("#use-a").press("Enter")
    expect(page.locator("#view-a h3")).to_have_text(page.locator("#candidate option:checked").inner_text())
    page.locator("#configure").press("Enter")
    page.locator("[name=demand]").fill("0")
    page.locator("#settings button.primary").press("Enter")
    assert page.locator("#plot button").count() == 0
    expect(page.locator("#plot")).to_contain_text("undefined")
    assert page.locator("#candidate option").count() == 6
    page.locator("#restore").press("Enter")
    expect(page.locator("#restore")).to_be_focused()
    expect(summary).to_have_text(["85 / 108","83 / 108","42.9%","66.7%"])
    assert page.locator("#intro-copy").inner_text() == initial
    assert page.locator("#district").input_value() == "2"
    assert page.locator("#access input[value=local]").is_checked()
    assert page.locator("#quick-demand").input_value() == "100"
    expect(page.locator("#hour")).to_have_text("Hour 3")
    page.set_viewport_size({"width":360,"height":800})
    expect(page.locator("#view-b")).to_be_visible()
    page.locator("#map-choice input[value=b]").press("ArrowLeft")
    expect(page.locator("#view-a")).to_be_visible()
    expect(page.locator("#view-b")).to_be_hidden()
    assert page.locator("#at-a-glance").is_visible()
    assert not errors, errors


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=ROOT)) as server:
        URL = f"http://127.0.0.1:{server.server_port}"
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"))
            print("Chromium",browser.version, flush=True)
            suite(browser.new_page(reduced_motion="reduce"))
            shared_suite(browser.new_page(reduced_motion="reduce"))
            release_journey(browser.new_page(reduced_motion="reduce"))
            browser.close()
        server.shutdown()
    print("Browser checks passed")
