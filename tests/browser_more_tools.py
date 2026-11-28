import functools
import socketserver
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import browser_bench as BB
import browser_soc as B

check, msg, mount = B.check, B.msg, B.mount


def click_wait(page, sel, until, timeout=60000):
    page.click(sel)
    page.wait_for_function("(re) => new RegExp(re).test(document.querySelector('[data-r=msg]').textContent)", arg=until, timeout=timeout)
    return msg(page)


def ir(page, cases):
    mount(page, "timeline", cases["phish"])
    page.fill('[data-r="q"]', "hr-pc07")
    page.click('[data-r="go"]')
    page.locator(".tt-star").first.click()
    m = click_wait(page, '[data-r="done"]', "key events from")
    check("1 key events from 2026-11-02" in m, f"the timeline merges logs, keeps real times and saves starred events ({m[:90]})")
    mount(page, "proctree", cases["quietdns"])
    m = msg(page)
    check("with warnings" in m and page.locator(".tr-flag").count() >= 2, f"the process tree flags the downloaded program ({m[:90]})")
    mount(page, "edr", cases["quietdns"])
    first = page.locator('[data-r="dlist"] tr[data-k]').first
    check("Critical" in first.inner_text() and "T1071.004" in first.inner_text() and "msteams-update.exe" in first.inner_text(), "the EDR console puts the DNS tunnel first, as critical")
    first.click()
    page.click('[data-a="iso"]')
    check("can now talk only to this console" in msg(page), f"isolating the laptop explains what still works ({msg(page)[:80]})")
    page.locator(".ed-n", has_text="msteams-update.exe").click()
    page.click('[data-a="killtree"]')
    check("scheduled task" in msg(page) and "Quarantine the file too" in msg(page), f"killing without quarantine warns that the scheduled task brings it back ({msg(page)[:90]})")
    page.click('[data-a="quar"]')
    page.locator(".ed-n", has_text="ms-teams.exe").click()
    page.click('[data-a="kill"]')
    check("normal system process" in msg(page), "killing the real Teams, started by Windows, is warned about")
    page.click('[data-r="done"]')
    check(msg(page).startswith("Isolated 1 host, killed 3 processes, quarantined 1 file"), f"the response is saved ({msg(page)[:80]})")
    mount(page, "edr", cases["miner"])
    check("Critical" in page.inner_text('[data-r="dlist"]') and "mining-pool port" in page.inner_text('[data-r="dlist"]'), "on the Linux build server the EDR console catches the coin miner")
    mount(page, "hex", cases["web01"])
    page.select_option('[data-r="file"]', "suspect/kworkerd")
    m = click_wait(page, '[data-r="hash"]', "Hashed")
    check("SHA-256" in page.inner_text('[data-r="hashes"]'), "the hex tool hashes a file")
    page.fill('[data-r="by"]', "Analyst A")
    page.click('[data-r="log"]')
    check(page.inner_text('[data-r="cn"]') == "1", "the custody log records the hash and who handled it")
    mount(page, "tabletop", cases["ddos"])
    for _ in range(5):
        if page.locator(".tb-ch").count():
            page.locator(".tb-ch").first.click()
    check("Score 8 of 8" in page.inner_text('[data-r="scene"]'), "the best path through the DDoS tabletop scores full marks")
    mount(page, "report", cases["phish"])
    page.select_option('[data-r="tpl"]', "roe")
    m = click_wait(page, '[data-r="check"]', "sections are complete")
    check("0 of 7" in m, f"an empty rules of engagement is flagged as incomplete ({m})")


def eng(page, cases):
    mount(page, "firewall", cases["web01"])
    check("5 of 5 distinct flows are allowed" in msg(page), f"the saved firewall allows every flow, including the C2 ({msg(page)[:80]})")
    rules = page.input_value('[data-r="rules"]').replace("allow tcp dmz -> internet:any", "allow tcp dmz -> internet:443")
    page.fill('[data-r="rules"]', rules)
    page.click('[data-r="go"]')
    check("3 of 5" in msg(page), f"tightening outbound rules blocks the C2 port ({msg(page)[:80]})")
    mount(page, "ids", cases["quietdns"])
    m = click_wait(page, '[data-r="go"]', "alert")
    check("sid 1000002" in m, f"the example IDS rule catches the DNS tunnel ({m[:100]})")
    mount(page, "harden", cases["web01"])
    m = click_wait(page, '[data-r="go"]', "checks pass")
    check("fail" in m, f"the hardening audit finds weak settings ({m[:90]})")
    page.select_option('[data-r="file"]', "config/sshd_config")
    page.fill('[data-r="text"]', page.input_value('[data-r="text"]').replace("PermitRootLogin yes", "PermitRootLogin no"))
    m2 = click_wait(page, '[data-r="go"]', "checks pass")
    check(int(m2.split(" of ")[0]) == int(m.split(" of ")[0]) + 1, "fixing one sshd setting passes one more check")
    mount(page, "patch", cases["web01"])
    page.fill('[data-r="vec"]', "CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H")
    page.click('[data-r="read"]')
    check(page.inner_text('[data-r="score"]').startswith("8.8"), "the CVSS calculator gives EternalBlue's 8.8")
    page.click('[data-r="rank"]')
    check("LAB-2026-0101" in page.locator('[data-r="list"] tr').nth(1).inner_text(), "the exploited, internet-facing upload bug ranks first")
    vulnscan(page, cases)
    mount(page, "identity", cases["insider"])
    page.click('[data-t="paths"]')
    page.select_option('[data-r="goal"]', "dc01")
    page.click('[data-r="find"]')
    check("6 steps" in msg(page), f"r.menon has a 6-step path to the domain controller ({msg(page)[:90]})")
    mount(page, "mailauth", cases["phish"])
    page.select_option('[data-r="mail"]', "reported/password-expiry.eml")
    m = click_wait(page, '[data-r="go"]', "DMARC")
    check("DMARC fail" in m and "reject" in page.inner_text('[data-r="res"]'), "the spoofed IT email fails DMARC and is rejected")
    mount(page, "soar", cases["phish"])
    m = click_wait(page, '[data-r="go"]', "automatic actions")
    check("Isolated: hr-pc07" in m, f"the example playbook isolates the infected PC ({m[:100]})")
    mount(page, "parse", cases["web01"])
    page.select_option('[data-r="file"]', "access.log")
    page.select_option('[data-r="ex"]', "access")
    m = click_wait(page, '[data-r="go"]', "lines parsed")
    check("13 of 13" in m, f"the access log pattern parses every line ({m[:60]})")


def vulnscan(page, cases):
    web = dict(cases["web01"])
    for n in ("hosts.txt", "scan_creds.txt"):
        web["net/" + n] = (B.CASES / "web01" / "net" / n).read_text(encoding="utf-8")
    row = lambda k: page.locator(f"[data-r=flist] tr[data-k='{k}']")

    def scan(button="go"):
        page.click(f'[data-r="{button}"]')
        page.wait_for_function("() => /Scan of \\d+ hosts? finished/.test(document.querySelector('[data-r=msg]').textContent)", timeout=30000)
        return msg(page)

    mount(page, "vulnscan", web)
    page.fill('[data-r="targets"]', "203.0.113.7")
    page.click('[data-r="go"]')
    check(msg(page).startswith("Not in scope: 203.0.113.7"), f"the scanner refuses the attacker's server as out of scope ({msg(page)[:70]})")
    page.fill('[data-r="targets"]', "10.0.0.0/24")
    page.select_option('[data-r="when"]', "now")
    m = scan()
    check("production server" in m or "production servers" in page.inner_text('[data-r="logtext"]'), "scanning db01 and web01 at 14:00 on a weekday is warned about")
    page.click('[data-t="scope"]')
    page.select_option('[data-r="when"]', "window")
    m = scan()
    check("18 findings" in m and "1 critical" in m and "2 known to be exploited" in m, f"a safe scan of web01's network counts the findings ({m[:120]})")
    check(page.locator("[data-r=flist] tr[data-k]").first.get_attribute("data-k").startswith("AV-1501@"), "known exploited sorts to the top")
    row("AV-1501@10.0.0.5:80").click()
    check(msg(page).startswith("AV-1501 on web01:80: High 8.8. Known exploited"), f"opening a finding says why it comes first ({msg(page)[:80]})")
    row("AV-1001@10.0.0.5:22").click()
    check("3ubuntu0.10" in page.inner_text("[data-r=detail]") and "very likely a false positive" in page.inner_text("[data-r=detail]"), "the OpenSSH finding explains the back-ported package")
    page.select_option('[data-r="ts"]', "fp")
    page.fill('[data-r="why"]', "short")
    page.click('[data-r="tri"]')
    check("needs a reason" in msg(page), "a false positive without a reason is refused")
    page.fill('[data-r="why"]', "Ubuntu package 1:8.9p1-3ubuntu0.10 has the back-ported fix")
    page.click('[data-r="tri"]')
    check(msg(page).startswith("False positive: AV-1001@10.0.0.5:22."), f"the false positive is saved with its proof ({msg(page)[:80]})")
    row("AV-1003@10.0.0.5:22").click()
    page.select_option('[data-r="ts"]', "accepted")
    page.fill('[data-r="owner"]', "")
    page.click('[data-r="tri"]')
    check("needs an owner" in msg(page), "an accepted risk without an owner and a review date is refused")
    page.fill('[data-r="owner"]', "Web team lead")
    page.fill('[data-r="until"]', "2027-01-31")
    page.click('[data-r="tri"]')
    check(msg(page).startswith("Accepted risk: AV-1003@10.0.0.5:22.") and "Risk register" in msg(page), f"the accepted risk says where it went ({msg(page)[:100]})")
    row("AV-1501@10.0.0.5:443").locator("input[data-sel]").check()
    page.click('[data-r="send"]')
    check(msg(page).startswith("Sent 1 finding to CVSS and patch priority"), f"chosen findings go to patch priority ({msg(page)[:60]})")
    mount(page, "patch", web)
    check("1 sent from the Vulnerability scanner" in page.inner_text("[data-r=note]"), "patch priority picks up what the scanner sent, without retyping")
    page.click('[data-r="rank"]')
    check("Uploaded files run as PHP (port 443)" in page.inner_text('[data-r="list"]'), "the sent finding is ranked with the case's list")
    mount(page, "risk", web)
    check("1 accepted risk waiting" in page.inner_text("[data-r=note]") and page.is_visible('[data-r="scan"]'), "the Risk register sees the scanner's accepted risk")
    page.click('[data-r="scan"]')
    check(msg(page).startswith("Added 1 accepted risk from the Vulnerability scanner"), f"the accepted risk is added without retyping ({msg(page)[:80]})")
    vals = page.eval_on_selector_all('[data-r="tbl"] input', "xs => xs.map(x => x.value)")
    check("web01:22" in vals and "Web team lead" in vals and "2027-01-31" in vals, f"the row keeps the asset, owner and review date ({vals[-9:]})")
    page.click('[data-r="scan"]')
    check("already in the register" in msg(page), "adding twice doesn't make a duplicate")
    page.locator('[data-r="tbl"] [data-del]').last.click()
    mount(page, "harden", cases["web01"])
    page.select_option('[data-r="file"]', "config/sshd_config")
    page.fill('[data-r="text"]', page.input_value('[data-r="text"]').replace("PasswordAuthentication yes", "PasswordAuthentication no"))
    click_wait(page, '[data-r="go"]', "checks pass")
    mount(page, "vulnscan", web)
    page.select_option('[data-r="when"]', "window")
    scan()
    page.click('[data-t="scope"]')
    check(row("AV-1003@10.0.0.5:22").count() == 0 and row("AV-1001@10.0.0.5:22").count() == 1, "a fix made in the Hardening audit is gone on the next scan, the rest stays")
    page.select_option('[data-r="type"]', "cred")
    m = scan("rescan")
    check(m.startswith("Rescan:") and "AV-1001@10.0.0.5:22" in m, f"a credentialed rescan proves the OpenSSH finding away ({m[:100]})")
    check("Not affected (proved by local checks): AV-1001 on web01:22" in page.inner_text("[data-r=flist]"), "the proof is shown under the findings")
    check(row("AV-2001@10.0.0.9:0").count() == 1, "the credentialed scan finds Log4Shell on db01, which the network scan can't see")
    page.click('[data-t="scope"]')
    page.select_option('[data-r="type"]', "safe")
    page.select_option('[data-r="where"]', "internet")
    scan()
    keys = page.eval_on_selector_all("[data-r=flist] tr[data-k]", "rs => rs.map(r => r.getAttribute('data-k'))")
    check(keys and all(k.startswith(("AV-11", "AV-15")) and k.endswith((":80", ":443")) for k in keys), f"from the internet only the web ports the firewall allows are seen ({keys[:4]})")
    page.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('aayat-share-')).forEach(k => localStorage.removeItem(k))")


def cloud_pen_grc(page, cases):
    mount(page, "cloudiam", cases["cloudkey"])
    m = click_wait(page, '[data-r="replay"]', "would still be allowed")
    check(m.startswith("29 of 30"), f"with the leaked key's policy, every attacker action but the guarded one is allowed ({m[:70]})")
    pol = page.input_value('[data-r="pol"]').replace('{"effect": "Allow", "actions": ["*"], "resources": ["*"]}]}]},\n  {"name": "lina"',
                                                     '{"effect": "Allow", "actions": ["DeployService"], "resources": ["service/mobile-api-*"], "conditions": {"source_ip": ["10.40.0.0/16"]}}]}]},\n  {"name": "lina"', 1)
    page.fill('[data-r="pol"]', pol)
    m = click_wait(page, '[data-r="replay"]', "would still be allowed")
    check(m.startswith("0 of 30") and "0 of 3 normal" in m, f"least privilege stops the attack and keeps normal work ({m[:120]})")
    mount(page, "codescan", cases["cloudkey"])
    m = click_wait(page, '[data-r="go"]', "secrets")
    check("8 secrets" in m and "4 vulnerable packages" in m, f"the scanner finds secrets, packages and config problems ({m})")
    mount(page, "jwt", cases["web01"])
    m = click_wait(page, '[data-r="guess"]', "Found it|None of")
    check("nimbumart" in m, f"the JWT secret falls to a wordlist ({m[:80]})")
    mount(page, "regex", cases["web01"])
    page.select_option('[data-r="file"]', "auth.log")
    page.fill('[data-r="pat"]', r"Failed password for (?:invalid user )?(\S+) from (\S+)")
    m = click_wait(page, '[data-r="go"]', "match")
    check(m.startswith("7 matches"), f"the regex finds the 7 failed logins ({m[:40]})")
    page.fill('[data-r="pat"]', "(a+)+$")
    page.click('[data-r="go"]')
    check("catastrophic" in page.inner_text('[data-r="warn"]'), "a ReDoS-prone pattern is warned about")
    mount(page, "crack", cases["web01"])
    m = click_wait(page, '[data-r="go"]', "Cracked", 120000)
    check(m.startswith("Cracked 4 of 5"), f"four weak passwords crack and the strong one doesn't ({m[:60]})")
    mount(page, "risk", cases["web01"])
    page.click('[data-r="ex"]')
    m = click_wait(page, '[data-r="done"]', "risks")
    check("3 risks" in m, f"the risk register scores and checks risks ({m[:60]})")
    mount(page, "threatmodel", cases["web01"])
    page.click('[data-t="tree"]')
    page.click('[data-r="solve"]')
    check("costs 3" in page.inner_text('[data-r="tout"]'), "the attack tree finds SQL injection as the cheapest attack")
    mount(page, "compliance", cases["web01"])
    page.select_option('[data-r="fw"]', "certin")
    page.locator('[data-f="s"]').first.select_option("met")
    m = click_wait(page, '[data-r="done"]', "requirements")
    check("1 met" in m and "no evidence" in m, f"a requirement marked met without evidence is called out ({m[:120]})")


def csrf(browser, base):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    config = (B.SITE / "assets" / "config.js").read_text(encoding="utf-8") + "\nif (window.APCYBER_PAYWALL) window.APCYBER_PAYWALL.enabled = false;\n"
    page.route("**/assets/config.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body=config))
    page.goto(base + "/shop.html")
    page.wait_for_selector(".sh-grid", timeout=60000)
    page.fill("#sh-url", "/#/lab/attacker")
    page.click("#sh-goto")
    page.wait_for_selector("#sh-evil-html")
    page.fill("#sh-evil-html", '<form action="https://nimbu.shop/account/newsletter" method="POST"><input name="email" value="me@evil.example"></form><script>document.forms[0].submit()</script>')
    page.click("[data-csrf]")
    out = page.inner_text("#sh-evil-out")
    check("newsletter email is now me@evil.example" in out and "aayat{" in out, f"the CSRF mission changes Jim's email and shows the flag ({out[:120]})")
    page.fill("#sh-evil-html", '<form action="https://nimbu.shop/account/newsletter" method="GET"><input name="email" value="x@evil.example"></form>')
    page.click("[data-csrf]")
    check("405" in page.inner_text("#sh-evil-out"), "a GET form is refused, so students learn the method matters")
    check("Change Jim's email" in page.inner_text("#sh-missions"), "the CSRF mission is listed")
    check(not errors, f"no page errors on the shop ({errors[:3]})")
    page.close()


def notebook(browser, base):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    config = (B.SITE / "assets" / "config.js").read_text(encoding="utf-8") + "\nif (window.APCYBER_PAYWALL) window.APCYBER_PAYWALL.enabled = false;\n"
    page.route("**/assets/config.js", lambda route: route.fulfill(status=200, content_type="application/javascript", body=config))
    page.goto(base + "/notebook.html?ref=rb-phish&runbook=phish")
    page.wait_for_selector("#pb-dock", state="attached", timeout=60000)
    page.wait_for_function("document.querySelectorAll('#nb-cells .nb-cell').length > 5", timeout=60000)
    text = page.inner_text("body")
    check("Playbook v1.1" in text, "the runbook briefing shows the playbook card")
    page.evaluate("document.querySelector('#pb-dock [data-tab=\"tool-more\"]').click()")
    page.wait_for_selector('#pb-p-tool-more [data-more="sigma"]', timeout=30000)
    groups = page.eval_on_selector_all("#pb-p-tool-more h4", "hs => hs.map(h => h.textContent)")
    check(len(groups) == 6, f"More tools lists the six job paths ({groups})")
    page.click('#pb-p-tool-more [data-more="sigma"]')
    page.wait_for_function("() => { const n = document.querySelector('#pb-p-tool-more [data-r=note]'); return n && /events/.test(n.textContent); }", timeout=60000)
    page.click('#pb-p-tool-more [data-r="go"]')
    check("matched 1 of" in page.inner_text('#pb-p-tool-more [data-r="msg"]'), "a tool opened from More tools works on the runbook's case")
    page.click('#pb-p-tool-more [data-r="save"]')
    page.wait_for_selector('#nb-cells .tool-step[data-tool="sigma"]', timeout=30000)
    check(True, "Add to notebook puts a Sigma step in the runbook")
    check(not errors, f"no page errors on the notebook ({errors[:3]})")
    page.close()


VARIANT = """async () => {
  const m = await AayatVM.manifest('web01');
  const files = await AayatVM.caseFiles('web01');
  const hash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');
  const text = m.template.map(c => c.s).join('\\n');
  return { v: m.variant, n: m.variantCount, auth: files['auth.log'].includes('203.0.113.91'), old: files['auth.log'].includes('203.0.113.7 '),
    newHash: text.includes(await hash('203.0.113.91')), oldHash: text.includes(await hash('203.0.113.7')), play: JSON.stringify(m.playbook).includes('203.0.113.91') };
}"""


def evidence(browser, base):
    page = browser.new_page()
    page.goto(base + "/notebook.html?ref=rb-web01&runbook=web01&evidence=1")
    page.wait_for_function("document.querySelectorAll('#nb-cells .nb-cell').length > 5", timeout=60000)
    check("evidence set 2 of 3" in page.inner_text("body"), "the briefing says which evidence set the student has")
    r = page.evaluate(VARIANT)
    check(r["v"] == 1 and r["auth"] and not r["old"], f"evidence set 2 has its own attacker address in the logs ({r})")
    check(r["newHash"] and not r["oldHash"], "the answer check expects that set's address, not the original")
    check(r["play"], "the playbook text matches the student's evidence")
    page.goto(base + "/notebook.html?ref=rb-web01b&runbook=web01&evidence=0")
    page.wait_for_function("document.querySelectorAll('#nb-cells .nb-cell').length > 5", timeout=60000)
    check(page.evaluate("AayatVM.caseFiles('web01').then(f => f['auth.log'].includes('203.0.113.7 '))"), "evidence set 1 is the original case")
    page.close()


BENCH_SRC = Path(__file__).resolve().parents[1] / "source" / "benches"


def bench_desk(browser, base, trial=False):
    page = browser.new_page(viewport={"width": 1500, "height": 950})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if not trial:
        page.add_init_script(BB.LABS)
    page.goto(base + "/workstation.html" + ("?trial=1" if trial else ""))
    page.wait_for_selector(".ws-signbtn", timeout=30000)
    page.click(".ws-signbtn")
    page.wait_for_function("() => window.AayatDesk && window.AayatBench && document.querySelector('#ws-start-menu [data-p=benches]')", timeout=30000)
    page.evaluate("() => document.querySelectorAll('.ws-win [data-w=close]').forEach(b => b.click())")
    return page, errors


def bench_win(page):
    return page.locator(".ws-win", has=page.locator(".sb"))


def benches(browser, base):
    import json
    page, errors = bench_desk(browser, base)
    index = json.loads((B.SITE / "assets" / "bench" / "index.json").read_text(encoding="utf-8"))
    soft = [b for b in index if b["program"] != "bench"]
    check(len(soft) == len([d for d in BENCH_SRC.iterdir() if (d / "bench.json").exists()]), f"every program bench in source\\benches is in the index ({len(soft)})")
    page.click("#ws-start")
    page.click("#ws-start-menu [data-p=benches]")
    page.wait_for_selector(".sb-steps li", timeout=20000)
    check(bench_win(page).count() == 1, "Start, Workplace, Practice benches opens the bench window")
    for b in index:
        if b["program"] == "bench":
            page.evaluate("(id) => AayatDesk.run('bench', { bench: 'practice:' + id })", b["id"])
            page.wait_for_selector(".hb-tasks li", timeout=20000)
            check(page.locator(".hb-tasks li").count() > 0, f"the network bench {b['id']} opens on the Hardware bench with its work order")
            page.evaluate("() => document.querySelectorAll('.ws-win').forEach(w => { if (w.querySelector('.hb')) w.querySelector('[data-w=close]').click(); })")
            continue
        src = json.loads((BENCH_SRC / b["id"] / "bench.json").read_text(encoding="utf-8"))
        page.evaluate("(id) => AayatBench.soft({ bench: id })", b["id"])
        page.wait_for_function("(n) => document.querySelectorAll('.sb-steps > li').length === n", arg=len(src["steps"]), timeout=20000)
        for lv in ("walk", "practice", "solo"):
            page.select_option(".sb [data-r=lv]", lv)
            want = src["steps"][0]["walk" if lv == "walk" else "task"]
            check(want[:40] in page.inner_text(".sb-steps"), f"{b['id']}: the {lv} level shows its own step text")
            check((page.locator(".sb-hint").count() == 0) == (lv == "solo"), f"{b['id']}: hints at {lv} are {'gone' if lv == 'solo' else 'there'}")
        page.select_option(".sb [data-r=lv]", "walk")
        page.click(".sb [data-r=go]")
        page.wait_for_selector(f".ws-win[aria-label*='practice bench'] .tl-box [data-r=note]", timeout=20000)
        page.wait_for_function("() => { const n = document.querySelector('.ws-win[aria-label*=\"practice bench\"] [data-r=note]'); return n && n.textContent && !/Loading/.test(n.textContent); }", timeout=30000)
        check(page.locator(".sb-steps > li").first.get_attribute("class") == "ok", f"{b['id']}: opening the program from the bench ticks the first step")
        status = page.inner_text(".ws-win[aria-label*='practice bench'] .ws-status")
        check("practice bench" in status, f"{b['id']}: the program says it is on the practice bench ({status[:80]})")
        for s in src["steps"]:
            for j, (q, a) in enumerate(s.get("ask", [])):
                form = page.locator(f".sb-ask[data-ask='{s['id']}.{j}']")
                if j == 0 and s["id"] == src["steps"][1]["id"]:
                    form.locator("input").fill("not the answer")
                    form.locator("button").click()
                    page.wait_for_function("(k) => /Not quite/.test(document.querySelector(`.sb-ask[data-ask='${k}'] [data-m]`).textContent)", arg=f"{s['id']}.{j}", timeout=5000)
                form.locator("input").fill(a[0] if isinstance(a, list) else a)
                form.locator("button").click()
                page.wait_for_selector(f".sb-ask.ok[data-ask='{s['id']}.{j}']", timeout=5000)
        done = page.locator(".sb-steps > li.ok").count()
        check(done == len(src["steps"]), f"{b['id']}: every step's answers are accepted ({done} of {len(src['steps'])})")
        page.evaluate("() => document.querySelectorAll('.ws-win').forEach(w => { if (/practice bench/.test(w.getAttribute('aria-label'))) w.querySelector('[data-w=close]').click(); })")
    edr(page)
    vulnscan_bench(page)
    check(not errors, f"no page errors on the practice benches ({errors[:3]})")
    page.close()
    page, errors = bench_desk(browser, base, trial=True)
    page.evaluate("() => AayatDesk.run('benches')")
    page.wait_for_selector(".sb-steps li", timeout=20000)
    check(not page.is_disabled(".sb [data-r=go]"), "on the trial desk the free bench can be played")
    check(not errors, f"no page errors on the trial desk's benches ({errors[:3]})")
    page.close()


def edr(page):
    page.evaluate("() => AayatBench.soft({ bench: 'edr-marigold' })")
    page.wait_for_selector(".sb-steps li", timeout=20000)
    page.click(".sb [data-r=go]")
    win = page.locator(".ws-win[aria-label='EDR console: practice bench']").last
    win.locator("[data-r=dlist] tr[data-k]").first.wait_for(timeout=20000)
    rows = win.locator("[data-r=dlist] tr[data-k]").count()
    check(rows == 12, f"the EDR console reads the bench's own evidence: 12 detections ({rows})")
    first = win.locator("[data-r=dlist] tr[data-k]").first.inner_text()
    check("fs01" in first and "Critical" in first, "the backup decoy sorts to the top as critical, so the student has to judge it")
    check("lsass" in win.locator("[data-r=dlist]").inner_text(), "the lsass dump on recep-pc01 is listed")

    def host(h):
        win.locator(".tl-tabs [data-t=hosts]").click()
        win.locator(f"tr[data-h='{h}']").click()

    def proc(pid):
        win.locator(f".ed-n[data-k$='|{pid}']").click()

    host("fs01")
    win.locator("[data-a=iso]").click()
    win.locator("[data-r=done]").click()
    page.wait_for_selector(".sb-fix .sb-why li", timeout=5000)
    why = page.inner_text(".sb-fix")
    check("fs01 or doc-lt02 is isolated" in why and "checks pass" in why, f"isolating the file server is caught, with the reason ({why[:120]})")
    host("fs01")
    win.locator("[data-a=iso]").click()
    tp = {"acct-pc03": [3712, 3840, 3901, 3955], "recep-pc01": [6120, 6188]}
    fp = {"fs01": [8812, 9140, 9476], "recep-pc01": [4410], "acct-pc03": [5120], "doc-lt02": [4022]}
    win.locator(".tl-tabs [data-t=det]").click()
    for verdict, group in (("tp", tp), ("fp", fp)):
        for h, pids in group.items():
            for pid in pids:
                win.locator(f"[data-r=dlist] select[data-v='{h}|{pid}']").select_option(verdict)
    host("acct-pc03")
    win.locator("[data-a=iso]").click()
    proc(3712)
    win.locator("[data-a=killtree]").click()
    proc(3840)
    win.locator("[data-a=quar]").click()
    host("recep-pc01")
    win.locator("[data-a=iso]").click()
    proc(6120)
    win.locator("[data-a=killtree]").click()
    win.locator("[data-a=quar]").click()
    win.locator("[data-r=done]").click()
    page.wait_for_selector(".sb-fix.ok", timeout=5000)
    check("Contained." in page.inner_text(".sb-fix"), "the right response passes fix and prove")
    check("complete" in page.inner_text(".sb [data-r=count]"), f"the bench is complete ({page.inner_text('.sb [data-r=count]')})")
    saved = page.evaluate("() => JSON.parse(localStorage.getItem('ws-sbench-edr-marigold'))")
    check(bool(saved and saved.get("doneAt") and saved.get("fixedAt")), "progress is saved like a lab")
    page.evaluate("() => document.querySelectorAll('.ws-win').forEach(w => { if (w.querySelector('.sb')) w.querySelector('[data-w=close]').click(); })")
    win.locator(".ws-menubar [data-m=file]").click()
    page.locator("#ws-ctx button", has_text="Practice bench").click()
    page.wait_for_selector(".sb-steps li", timeout=20000)
    check(page.input_value(".sb [data-r=pick]") == "soft:edr-marigold", "the program's File menu opens its own practice bench")


def vulnscan_bench(page):
    page.evaluate("() => document.querySelectorAll('.ws-win').forEach(w => { if (w.querySelector('.sb') || /practice bench/.test(w.getAttribute('aria-label'))) w.querySelector('[data-w=close]').click(); })")
    page.evaluate("() => AayatBench.soft({ bench: 'vulnscan-tulsi' })")
    page.wait_for_selector(".sb-steps li", timeout=20000)
    page.click(".sb [data-r=go]")
    win = page.locator(".ws-win[aria-label='Vulnerability scanner: practice bench']").last
    win.locator("[data-r=known] tr").nth(1).wait_for(timeout=20000)
    check("no: not in scope" in win.locator("[data-r=known]").inner_text(), "the bench's asset list marks SkyRoute's server as not ours")
    win.locator("[data-r=when]").select_option("window")
    win.locator("[data-r=type]").select_option("cred")
    win.locator("[data-r=go]").click()
    win.locator("[data-r=flist] tr[data-k]").first.wait_for(timeout=30000)

    def mark(key, status, why=""):
        win.locator(f"[data-r=flist] tr[data-k='{key}']").click()
        win.locator("[data-r=ts]").select_option(status)
        if why:
            win.locator("[data-r=why]").fill(why)
        win.locator("[data-r=tri]").click()

    mark("AV-1201@192.168.20.10:445", "fp", "the scanner is wrong about this one")
    page.wait_for_selector(".sb-fix .sb-why li", timeout=5000)
    check("real problem is marked as a false positive" in page.inner_text(".sb-fix"), "marking a real problem as a false positive is caught, with the reason")
    mark("AV-1201@192.168.20.10:445", "confirmed")
    mark("AV-2002@192.168.20.10:0", "confirmed")
    mark("AV-1003@192.168.20.20:22", "confirmed")
    mark("AV-1111@192.168.20.20:443", "fp", "Ubuntu 22.04 package nginx 1.18.0-6ubuntu14.4, supported until April 2027")
    page.wait_for_selector(".sb-fix.ok", timeout=5000)
    check("insurer can trust" in page.inner_text(".sb-fix"), "the right triage from a credentialed scan passes fix and prove")
    page.evaluate("() => document.querySelectorAll('.ws-win').forEach(w => { if (w.querySelector('.sb') || /practice bench/.test(w.getAttribute('aria-label'))) w.querySelector('[data-w=close]').click(); })")


def main():
    from playwright.sync_api import sync_playwright
    sys.stdout.reconfigure(encoding="utf-8")
    handler = functools.partial(B.Quiet, directory=str(B.SITE))
    with socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler) as server:
        base = f"http://127.0.0.1:{server.server_address[1]}"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cases = {c: B.case_files(c) for c in ("phish", "web01", "quietdns", "ddos", "insider", "cloudkey", "miner")}
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page, errors = B.open_page(browser, base)
            for name, fn in (("Incident responder", ir), ("Security engineer", eng), ("Cloud, testing and GRC", cloud_pen_grc)):
                print(name)
                try:
                    fn(page, cases)
                except Exception as e:
                    check(False, f"{name} ran without an exception ({e.__class__.__name__}: {str(e)[:240]})")
            check(not errors, f"no page errors in the tools ({errors[:3]})")
            print("Hack the shop: CSRF")
            csrf(browser, base)
            print("Evidence per student")
            try:
                evidence(browser, base)
            except Exception as e:
                check(False, f"the evidence check ran ({e.__class__.__name__}: {str(e)[:200]})")
            print("Practice benches")
            try:
                benches(browser, base)
            except Exception as e:
                check(False, f"the practice benches check ran ({e.__class__.__name__}: {str(e)[:240]})")
            print("Notebook: playbook and More tools")
            try:
                notebook(browser, base)
            except Exception as e:
                check(False, f"the notebook check ran ({e.__class__.__name__}: {str(e)[:200]})")
            browser.close()
        server.shutdown()
    print(f"\n{len(B.FAILS)} failed" if B.FAILS else "\nall passed")
    return 1 if B.FAILS else 0


if __name__ == "__main__":
    raise SystemExit(main())
