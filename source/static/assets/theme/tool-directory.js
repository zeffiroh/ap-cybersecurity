(function (global) {
  "use strict";
  var K = global.AayatTools.kit;
  var ED = ["Not configured", "Enabled", "Disabled"];
  var AUD = ["Not configured", "Success", "Success and Failure", "No auditing"];
  var SETTINGS = [
    ["pwlen", "Account policy", "Minimum password length", "C", ["Not configured", "8", "12", "14", "16"]],
    ["pwhist", "Account policy", "Enforce password history", "C", ["Not configured", "0", "12", "24"]],
    ["pwage", "Account policy", "Maximum password age (days)", "C", ["Not configured", "0 (never)", "90", "365"]],
    ["complex", "Account policy", "Password must meet complexity requirements", "C", ED],
    ["lockout", "Account policy", "Account lockout threshold", "C", ["Not configured", "0 (never)", "5", "10"]],
    ["lockdur", "Account policy", "Account lockout duration (minutes)", "C", ["Not configured", "15", "30"]],
    ["laps", "Local admin", "Manage the local administrator password (LAPS)", "C", ED],
    ["localadm", "Local admin", "Restricted groups: local Administrators", "C", ["Not configured", "Only Workstation-Admins and Domain-Admins"]],
    ["usball", "Removable storage", "All removable storage classes: deny all access", "C", ED],
    ["usbwrite", "Removable storage", "Removable disks: deny write access", "C", ED],
    ["autorun", "Removable storage", "Turn off AutoPlay", "C", ED],
    ["smb1", "Network", "SMB 1.0 client and server", "C", ED],
    ["smbsign", "Network", "Network server: digitally sign communications (always)", "C", ED],
    ["llmnr", "Network", "Turn off multicast name resolution (LLMNR)", "C", ED],
    ["ntlm", "Network", "Restrict NTLM: outgoing traffic to remote servers", "C", ["Not configured", "Allow all", "Audit all", "Deny all"]],
    ["lmhash", "Network", "Do not store LAN Manager hash value", "C", ED],
    ["fw", "Firewall", "Firewall: protect all network connections", "C", ED],
    ["fwin", "Firewall", "Firewall: inbound connections", "C", ["Not configured", "Block (default)", "Allow"]],
    ["rdp", "Remote access", "Allow users to connect remotely by using Remote Desktop", "C", ED],
    ["rdpnla", "Remote access", "Require Network Level Authentication for Remote Desktop", "C", ED],
    ["winrm", "Remote access", "Allow remote server management through WinRM", "C", ED],
    ["av", "Endpoint", "Turn off the antivirus", "C", ED],
    ["asr", "Endpoint", "Attack surface reduction: block Office from creating child processes", "C", ["Not configured", "Block", "Audit", "Off"]],
    ["applock", "Endpoint", "Application control: only signed or approved programs", "C", ["Not configured", "Enforce", "Audit only"]],
    ["bitlocker", "Endpoint", "Require drive encryption on the system drive", "C", ED],
    ["update", "Updates", "Configure automatic updates", "C", ["Not configured", "Install automatically", "Notify only", "Disabled"]],
    ["pslog", "Logging", "Turn on PowerShell script block logging", "C", ED],
    ["auditacct", "Logging", "Audit account management", "C", AUD],
    ["auditlogon", "Logging", "Audit logon events", "C", AUD],
    ["auditproc", "Logging", "Audit process creation (with command line)", "C", ED],
    ["logsize", "Logging", "Security log maximum size (MB)", "C", ["Not configured", "20", "256", "1024"]],
    ["ldapsign", "Domain controller", "Domain controller: LDAP server signing requirements", "C", ["Not configured", "None", "Require signing"]],
    ["guest", "Accounts", "Accounts: guest account status", "C", ED],
    ["denylogon", "User rights", "Deny log on locally", "C", ["Not configured", "Service accounts"]],
    ["denyrdp", "User rights", "Deny log on through Remote Desktop", "C", ["Not configured", "Domain-Admins"]],
    ["macro", "Office", "Block macros in Office files from the internet", "U", ED],
    ["screenlock", "Desktop", "Screen lock after (seconds), with password", "U", ["Not configured", "300", "600", "900"]],
    ["cmd", "Desktop", "Prevent access to the command prompt", "U", ED],
    ["regedit", "Desktop", "Prevent access to registry editing tools", "U", ED],
    ["ctrlpanel", "Desktop", "Prohibit access to Control Panel and settings", "U", ED],
    ["wallpaper", "Desktop", "Desktop wallpaper", "U", ["Not configured", "Company wallpaper"]]
  ].map(function (s) { return { id: s[0], area: s[1], name: s[2], scope: s[3], values: s[4] }; });
  var SET = {};
  SETTINGS.forEach(function (s) { SET[s.id] = s; });
  var ADMIN = "Domain-Admins";
  var CSS = ".da-box .da-cols{display:flex;gap:10px;align-items:flex-start}.da-box .da-tree{min-width:230px;max-height:420px;overflow:auto;border:1px solid #bbb;background:#fff;padding:4px 6px;font-size:13px}" +
    ".da-box .da-tree details{margin-left:10px}.da-box .da-tree summary{cursor:pointer}.da-box .da-o{display:block;border:0;background:none;padding:1px 4px;margin-left:14px;cursor:pointer;font:inherit;text-align:left}" +
    ".da-box .da-o:hover,.da-box .da-o.on{background:#dbe8f7}.da-box .da-off{color:#888;text-decoration:line-through}.da-box .da-k{color:#666;font-size:11px}.da-box .da-main{flex:1;min-width:0}" +
    ".da-box .da-path{border:1px solid #bbb;background:#fff;padding:6px 8px;margin-top:6px;font-size:13px}.da-box .da-gp{color:#1f4e8c}.da-box .da-warn{color:#a11}";

  function rootDn(domain) { return String(domain || "corp.lan").split(".").map(function (p) { return "DC=" + p; }).join(","); }
  function parent(dn) { return /^(OU|CN)=/.test(dn) && dn.indexOf(",") > 0 ? dn.slice(dn.indexOf(",") + 1) : ""; }
  function short(dn) { return /^(OU|CN)=/.test(dn) ? dn.split(",")[0].slice(3) : dn.replace(/DC=/g, "").replace(/,/g, "."); }
  function chain(dir, dn) { var out = []; while (dn) { if (dir.ous[dn]) out.unshift(dn); dn = parent(dn); } return out; }
  function under(dn, top) { return dn === top || dn.slice(-(top.length + 1)) === "," + top; }
  function split(s) { return String(s || "").split(/[;|]/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }

  function load(files) {
    var users = [], edges = [], cfg = {};
    Object.keys(files).forEach(function (n) {
      var t = files[n];
      if (/directory\.json$/i.test(n)) { try { cfg = JSON.parse(t); } catch (e) { cfg = {}; } return; }
      if (!/\.csv$/i.test(n)) return;
      var rows = K.csv(t);
      if (!rows.length) return;
      if ("user" in rows[0] && "groups" in rows[0]) users = users.concat(rows);
      if ("source" in rows[0] && "relation" in rows[0] && "target" in rows[0]) edges = edges.concat(rows);
    });
    var root = rootDn(cfg.domain);
    var dir = { domain: cfg.domain || "corp.lan", root: root, dc: cfg.dc || "dc01", you: cfg.you || "", now: cfg.now || "", incident: cfg.incident || "", admins: cfg.admins || (cfg.you ? [cfg.you] : []),
      ous: {}, users: {}, groups: {}, computers: {}, gpos: {}, svc: {}, edges: edges, log: [], gone: {}, found: !!(users.length || cfg.domain) };
    function ou(dn, gpos, extra) { if (!dir.ous[dn]) { dir.ous[dn] = { dn: dn, gpos: gpos || [], block: false, container: /^CN=/.test(dn) }; if (parent(dn)) ou(parent(dn)); } else if (gpos) dir.ous[dn].gpos = gpos; if (extra) Object.keys(extra).forEach(function (k) { dir.ous[dn][k] = extra[k]; }); return dn; }
    ou(root, []);
    (cfg.ous || []).forEach(function (o) { ou(o.dn, (o.gpos || []).slice(), { block: !!o.block }); });
    (cfg.gpos || []).forEach(function (g) { var s = {}; (g.settings || []).forEach(function (x) { s[x.id] = x.value; }); dir.gpos[g.name] = { name: g.name, enforced: !!g.enforced, settings: s }; });
    (cfg.service_accounts || []).forEach(function (s) { dir.svc[s.name] = s; });
    var extra = {};
    (cfg.users || []).forEach(function (u) { extra[u.name] = u; });
    function group(name) { if (!dir.groups[name]) dir.groups[name] = { name: name, scope: "global", members: [], note: "", protected: false }; return dir.groups[name]; }
    (cfg.groups || []).forEach(function (g) { var x = group(g.name); x.scope = g.scope || "global"; x.note = g.note || ""; x.protected = !!g["protected"]; });
    users.forEach(function (r) {
      var svc = /^svc-|service account/i.test(r.user + " " + r.title) || !!dir.svc[r.user], x = extra[r.user] || {};
      var dn = x.ou || (svc ? "OU=Service Accounts," + root : "OU=" + (r.department || "Staff") + ",OU=Staff," + root);
      ou(dn);
      dir.users[r.user] = { name: r.user, full: r.name || "", dept: r.department || "", title: r.title || "", enabled: !/disabled/i.test(r.status), leaving: r.leaving_on || "", mfa: r.mfa || "",
        last: r.last_logon || "", pwd: x.pwd_last_set || "", manager: x.manager || "", must: false, ou: dn, svc: svc };
      split(r.groups).forEach(function (g) { var x2 = group(g); if (x2.members.indexOf(r.user) < 0) x2.members.push(r.user); });
    });
    (cfg.computers || []).forEach(function (c) { ou(c.ou); dir.computers[c.name] = { name: c.name, ou: c.ou, os: c.os || "", note: c.note || "" }; });
    edges.forEach(function (e) {
      var rel = String(e.relation || "").toLowerCase();
      if (rel === "memberof") { var g = group(e.target); if (g.members.indexOf(e.source) < 0) g.members.push(e.source); }
      var n = e.target;
      if (/^(adminto|hassessionon|canbackup)$/.test(rel) && n && !dir.users[n] && !dir.groups[n] && !dir.computers[n]) dir.computers[n] = { name: n, ou: ou("CN=Computers," + root), os: "", note: "" };
    });
    return dir;
  }

  function kindOf(dir, n) { return dir.users[n] ? "u" : dir.groups[n] ? "g" : dir.computers[n] ? "c" : ""; }
  function direct(dir, n) { return Object.keys(dir.groups).filter(function (g) { return dir.groups[g].members.indexOf(n) >= 0; }).sort(); }
  function memberOf(dir, n) {
    var out = [], q = direct(dir, n);
    while (q.length) { var g = q.shift(); if (out.indexOf(g) >= 0) continue; out.push(g); q = q.concat(direct(dir, g)); }
    return out;
  }
  function people(dir, g, seen) {
    seen = seen || {};
    if (seen[g]) return [];
    seen[g] = 1;
    var out = [];
    ((dir.groups[g] || {}).members || []).forEach(function (m) { if (dir.users[m]) out.push(m); else if (dir.groups[m]) out = out.concat(people(dir, m, seen)); });
    return uniq(out);
  }
  function admins(dir) { return people(dir, ADMIN).filter(function (u) { return dir.users[u].enabled; }); }

  function scopeCode(dir, g, add) {
    var s = ((dir.groups[g] || {}).scope || "global").toLowerCase();
    return /local/.test(s) ? (add ? 4732 : 4733) : /universal/.test(s) ? (add ? 4756 : 4757) : (add ? 4728 : 4729);
  }
  var TEXT = { 4722: ["A user account was enabled.", "User Account Management"], 4724: ["An attempt was made to reset an account's password.", "User Account Management"],
    4725: ["A user account was disabled.", "User Account Management"], 4726: ["A user account was deleted.", "User Account Management"], 4738: ["A user account was changed.", "User Account Management"],
    4728: ["A member was added to a security-enabled global group.", "Security Group Management"], 4729: ["A member was removed from a security-enabled global group.", "Security Group Management"],
    4732: ["A member was added to a security-enabled local group.", "Security Group Management"], 4733: ["A member was removed from a security-enabled local group.", "Security Group Management"],
    4756: ["A member was added to a security-enabled universal group.", "Security Group Management"], 4757: ["A member was removed from a security-enabled universal group.", "Security Group Management"],
    5136: ["A directory service object was modified.", "Directory Service Changes"], 5137: ["A directory service object was created.", "Directory Service Changes"] };
  function event(dir, id, data) {
    var base = Date.parse(dir.now || "") || Date.now(), t = new Date(base + dir.log.length * 30000).toISOString().replace(/\.\d+Z$/, "Z");
    var d = { SubjectUserName: dir.you || "admin", SubjectDomainName: dir.domain.split(".")[0].toUpperCase() };
    Object.keys(data).forEach(function (k) { d[k] = data[k]; });
    var lines = Object.keys(data).map(function (k) { return "\t" + k + ":\t\t" + data[k]; }).join("\n");
    var e = { TimeCreated: t, EventID: id, Level: "Information", Keywords: "Audit Success", Provider: "Security-Auditing", Task: TEXT[id][1], Computer: dir.dc + "." + dir.domain,
      RecordID: 90001 + dir.log.length, Message: TEXT[id][0] + "\n\nSubject:\n\tAccount Name:\t\t" + d.SubjectUserName + "\n\nDetails:\n" + lines, Data: d };
    dir.log.push(e);
    return id;
  }

  function usbScope(dir, gpo, dn) {
    var g = dir.gpos[gpo];
    if (!g || g.settings.usball !== "Enabled") return [];
    return Object.keys(dir.computers).filter(function (c) { var x = dir.computers[c]; return under(x.ou, dn) && /usb|imaging/i.test(x.note + " " + x.ou); });
  }
  function linkedAt(dir, gpo) { return Object.keys(dir.ous).filter(function (dn) { return dir.ous[dn].gpos.indexOf(gpo) >= 0; }); }

  function act(dir, a, o, confirm) {
    o = o || {};
    var u = o.user && dir.users[o.user], msg = "", ids = [], inc = dir.incident ? " Log it in the incident timeline (" + dir.incident + ")." : "";
    function no(m) { return { ok: false, msg: m }; }
    function warn(m) { return { ok: false, warn: true, msg: "Wait. " + m + " Press again to do it anyway." }; }
    function done(m) { return { ok: true, msg: m + inc, ids: ids }; }
    if (/^(disable|enable|reset|delete)$/.test(a) && !u) return no("No user " + (o.user || "") + " in this directory.");
    if (a === "disable") {
      if (!u.enabled) return no(o.user + " is already disabled.");
      if (o.user === dir.you) return no("Refused: that is your own account. You would lock yourself out halfway through the change. Ask a second admin.");
      var da = admins(dir);
      if (da.indexOf(o.user) >= 0 && da.length === 1) return no("Refused: " + o.user + " is the last enabled member of " + ADMIN + ". Nobody could administer the domain.");
      if (dir.svc[o.user] && !confirm) return warn(o.user + " runs " + dir.svc[o.user].used_by + ". Disabling it stops that tonight. Rotate its password, deny it interactive logon and remove groups it doesn't need instead.");
      u.enabled = false;
      ids.push(event(dir, 4725, { TargetUserName: o.user }));
      return done("Disabled " + o.user + ". Event 4725 is in the Security log. Disable, don't delete: the account's SID, groups and mailbox stay for the investigation and any legal hold; delete it after the retention period. Next: reset its password and end its VPN and mail sessions.");
    }
    if (a === "enable") {
      if (u.enabled) return no(o.user + " is already enabled.");
      if (u.leaving && !confirm) return warn(o.user + " was marked as leaving on " + u.leaving + ". Check with the manager and HR before turning it back on.");
      u.enabled = true;
      ids.push(event(dir, 4722, { TargetUserName: o.user }));
      return done("Enabled " + o.user + ". Event 4722.");
    }
    if (a === "reset") {
      if (u.svc && !confirm) return warn(o.user + " is a service account: nobody signs in to change it. Set a long random password and update " + ((dir.svc[o.user] || {}).used_by || "the service that uses it") + " in the same change window.");
      u.must = !u.svc;
      u.pwd = (dir.now || new Date().toISOString()).slice(0, 10);
      ids.push(event(dir, 4724, { TargetUserName: o.user }));
      ids.push(event(dir, 4738, { TargetUserName: o.user, PasswordLastSet: u.pwd, UserAccountControl: u.must ? "User must change password at next logon" : "-" }));
      return done("Password reset for " + o.user + (u.must ? ", must change at next sign-in" : "") + ". Events 4724 and 4738. Give the new password through a channel you trust: in person, or a call to the number HR holds. Never in the same email thread.");
    }
    if (a === "delete") {
      if (o.user === dir.you) return no("Refused: that is your own account.");
      if (!confirm) return warn("Deleting can't be undone: the SID goes, so old files and logs show an unknown account, and the mailbox and group history are lost. During an investigation, disable instead and delete after the retention period.");
      direct(dir, o.user).forEach(function (g) { var m = dir.groups[g].members; m.splice(m.indexOf(o.user), 1); });
      delete dir.users[o.user];
      dir.gone[o.user] = 1;
      ids.push(event(dir, 4726, { TargetUserName: o.user }));
      return done("Deleted " + o.user + ". Event 4726.");
    }
    if (a === "add" || a === "remove") {
      var g = dir.groups[o.group], m = o.member;
      if (!g) return no("No group " + (o.group || "") + ".");
      if (!kindOf(dir, m)) return no("No user or group " + (m || "") + ".");
      if (a === "add") {
        if (g.members.indexOf(m) >= 0) return no(m + " is already in " + o.group + ".");
        if (m === o.group || memberOf(dir, o.group).indexOf(m) >= 0) return no("Refused: that would make a loop of groups inside each other.");
        if ((g["protected"] || o.group === ADMIN) && !confirm) return warn(o.group + " is Tier 0: its members can take over every machine. Use a separate admin account, add it only for the task and take it out after.");
        g.members.push(m);
        ids.push(event(dir, scopeCode(dir, o.group, true), { MemberName: m, TargetUserName: o.group }));
        return done("Added " + m + " to " + o.group + ". Event " + ids[0] + ".");
      }
      if (g.members.indexOf(m) < 0) return no(m + " is not a direct member of " + o.group + ". It may come through a nested group: check the group's members.");
      if (memberOf(dir, o.group).concat([o.group]).indexOf(ADMIN) >= 0) {
        var was = admins(dir), at = g.members.indexOf(m);
        g.members.splice(at, 1);
        var left = admins(dir);
        g.members.splice(at, 0, m);
        if (dir.you && was.indexOf(dir.you) >= 0 && left.indexOf(dir.you) < 0) return no("Refused: that takes away your own admin rights halfway through the change. Ask a second admin to do it.");
        if (was.length && !left.length) return no("Refused: that removes the last enabled member of " + ADMIN + ".");
      }
      if (dir.svc[m] && !confirm) return warn("Taking " + m + " out of " + o.group + " may break " + dir.svc[m].used_by + ". Check what it needs first and test the job after.");
      g.members.splice(g.members.indexOf(m), 1);
      ids.push(event(dir, scopeCode(dir, o.group, false), { MemberName: m, TargetUserName: o.group }));
      return done("Removed " + m + " from " + o.group + ". Event " + ids[0] + ".");
    }
    if (a === "move") {
      var obj = dir.users[o.name] || dir.computers[o.name];
      if (!obj) return no("Pick a user or computer to move.");
      if (!dir.ous[o.ou]) return no("No OU " + (o.ou || "") + ".");
      if (obj.ou === o.ou) return no(o.name + " is already in " + short(o.ou) + ".");
      var from = obj.ou;
      obj.ou = o.ou;
      ids.push(event(dir, 5136, { ObjectDN: "CN=" + o.name + "," + from, AttributeLDAPDisplayName: "distinguishedName", AttributeValue: "CN=" + o.name + "," + o.ou }));
      return done("Moved " + o.name + " to " + short(o.ou) + ". It now gets that OU's Group Policy. Event 5136.");
    }
    if (a === "gponew") {
      var nm = String(o.gpo || "").trim();
      if (!nm) return no("Give the new GPO a name that says what it does, like Engineering USB block.");
      if (dir.gpos[nm]) return no("A GPO called " + nm + " already exists.");
      dir.gpos[nm] = { name: nm, enforced: false, settings: {} };
      ids.push(event(dir, 5137, { ObjectDN: "CN={" + nm + "},CN=Policies,CN=System," + dir.root, ObjectClass: "groupPolicyContainer" }));
      return done("Created the GPO " + nm + ". It does nothing until you set something in it and link it to an OU. Event 5137.");
    }
    var G = dir.gpos[o.gpo];
    if (/^(gposet|link|unlink|enforce)$/.test(a) && !G) return no("Pick a GPO first.");
    if (a === "gposet") {
      var s = SET[o.setting];
      if (!s || s.values.indexOf(o.value) < 0) return no("Pick a setting and one of its values.");
      if (!confirm) {
        if (o.setting === "av" && o.value === "Enabled") return warn("That turns the antivirus off on every machine the GPO reaches. Attackers do exactly this.");
        if (o.setting === "smb1" && o.value === "Enabled") return warn("SMB 1.0 is the protocol old worms spread through. Find the one old device that needs it and isolate it instead.");
        if (o.setting === "fw" && o.value === "Disabled") return warn("That turns the firewall off. Open one port with a rule instead.");
        if (o.setting === "usball" && o.value === "Enabled") {
          var hit = [];
          linkedAt(dir, o.gpo).forEach(function (dn) { G.settings.usball = "Enabled"; hit = hit.concat(usbScope(dir, o.gpo, dn)); });
          delete G.settings.usball;
          if (hit.length) return warn(o.gpo + " is linked where " + uniq(hit).join(", ") + " will get it, and that machine builds laptops from USB installers. Link the block at the OU that needs it.");
        }
      }
      G.settings[o.setting] = o.value;
      ids.push(event(dir, 5136, { ObjectDN: "CN={" + o.gpo + "},CN=Policies,CN=System," + dir.root, AttributeLDAPDisplayName: "gPCMachineExtensionNames", AttributeValue: s.name + " = " + o.value }));
      return done("Set " + s.name + " to " + o.value + " in " + o.gpo + ". " + (linkedAt(dir, o.gpo).length ? "Machines pick it up at the next refresh (gpupdate, or within 90 minutes)." : "It is not linked anywhere yet.") + " Event 5136.");
    }
    if (a === "link" || a === "unlink") {
      var ou = dir.ous[o.ou];
      if (!ou) return no("Pick an OU.");
      if (ou.container) return no("Refused: " + short(o.ou) + " is a default container, not an OU. Group Policy can't link to it. Move the computers into an OU first.");
      if (a === "link") {
        if (ou.gpos.indexOf(o.gpo) >= 0) return no(o.gpo + " is already linked at " + short(o.ou) + ".");
        var risk = usbScope(dir, o.gpo, o.ou);
        if (risk.length && !confirm) return warn("Linking " + o.gpo + " at " + short(o.ou) + " blocks USB storage on " + risk.join(", ") + ", which builds new laptops from USB installers. The IT team would be stuck tomorrow. Link it at the Engineering workstations OU instead.");
        ou.gpos.push(o.gpo);
      } else {
        if (ou.gpos.indexOf(o.gpo) < 0) return no(o.gpo + " is not linked at " + short(o.ou) + ".");
        ou.gpos.splice(ou.gpos.indexOf(o.gpo), 1);
      }
      ids.push(event(dir, 5136, { ObjectDN: o.ou, AttributeLDAPDisplayName: "gPLink", AttributeValue: (a === "link" ? "added " : "removed ") + o.gpo }));
      return done((a === "link" ? "Linked " + o.gpo + " at " : "Unlinked " + o.gpo + " from ") + short(o.ou) + ". Check the result in Resulting policy. Event 5136.");
    }
    if (a === "enforce") {
      G.enforced = !G.enforced;
      ids.push(event(dir, 5136, { ObjectDN: "CN={" + o.gpo + "},CN=Policies,CN=System," + dir.root, AttributeLDAPDisplayName: "gPLink options", AttributeValue: G.enforced ? "Enforced" : "Not enforced" }));
      return done(o.gpo + (G.enforced ? " is now enforced: its settings win over GPOs linked lower down and pass through Block inheritance." : " is no longer enforced.") + " Event 5136.");
    }
    return no("Unknown action.");
  }

  function rsop(dir, dn, scope) {
    var list = [];
    chain(dir, dn).forEach(function (d) {
      var o = dir.ous[d];
      if (o.block) list = list.filter(function (x) { return dir.gpos[x.gpo] && dir.gpos[x.gpo].enforced; });
      o.gpos.forEach(function (g) { if (dir.gpos[g]) list.push({ gpo: g, at: d }); });
    });
    var win = {};
    function apply(x) { var s = dir.gpos[x.gpo].settings; Object.keys(s).forEach(function (k) { if (SET[k] && SET[k].scope === scope && s[k] !== "Not configured") win[k] = { id: k, area: SET[k].area, name: SET[k].name, value: s[k], gpo: x.gpo, at: x.at, enforced: dir.gpos[x.gpo].enforced }; }); }
    list.filter(function (x) { return !dir.gpos[x.gpo].enforced; }).forEach(apply);
    list.filter(function (x) { return dir.gpos[x.gpo].enforced; }).reverse().forEach(apply);
    return { order: list, settings: Object.keys(win).map(function (k) { return win[k]; }).sort(function (a, b) { return a.area < b.area ? -1 : a.area > b.area ? 1 : a.name < b.name ? -1 : 1; }) };
  }
  function blocked(dir) { return Object.keys(dir.computers).filter(function (c) { var s = rsop(dir, dir.computers[c].ou, "C").settings.filter(function (x) { return x.id === "usball"; })[0]; return s && s.value === "Enabled"; }).sort(); }
  function usbVerdict(dir) {
    var b = blocked(dir), eng = Object.keys(dir.computers).filter(function (c) { return /OU=Engineering,/i.test(dir.computers[c].ou); });
    if (!b.length) return "none";
    if (eng.length && eng.every(function (c) { return b.indexOf(c) >= 0; }) && b.every(function (c) { return eng.indexOf(c) >= 0; })) return "Engineering only";
    if (b.length === Object.keys(dir.computers).length) return "everywhere";
    return "partial";
  }

  function edgesNow(dir) {
    var out = [];
    Object.keys(dir.groups).forEach(function (g) {
      dir.groups[g].members.forEach(function (m) { if (dir.users[m] && !dir.users[m].enabled) return; if (kindOf(dir, m)) out.push({ source: m, relation: "MemberOf", target: g, note: "" }); });
    });
    dir.edges.forEach(function (e) {
      if (String(e.relation).toLowerCase() === "memberof") return;
      if (dir.users[e.source] && !dir.users[e.source].enabled) return;
      if (dir.gone[e.source] || dir.gone[e.target]) return;
      out.push(e);
    });
    return out;
  }
  function pathsFor(dir, from, edges) {
    var I = global.AayatTools.get && global.AayatTools.get("identity");
    edges = edges || edgesNow(dir);
    if (I && I.graph && I.paths) { var adj = I.graph(edges); return I.paths(adj, from, [ADMIN], 5).map(function (p) { return p.map(function (n, i) { return i ? { n: n, why: whyOf(adj, p[i - 1], n) } : { n: n }; }); }); }
    return [];
  }
  function whyOf(adj, a, b) { var e = (adj[a] || []).filter(function (x) { return x.to === b; })[0]; return e ? e.why : ""; }
  function reach(dir, edges) {
    edges = edges || edgesNow(dir);
    return Object.keys(dir.users).filter(function (u) { return dir.users[u].enabled && dir.admins.indexOf(u) < 0 && pathsFor(dir, u, edges).length; }).sort();
  }

  function mount(el, ctx) {
    K.css("tool-directory-css", CSS);
    var dir = null, files = {}, sel = null, tab = "obj", warned = {}, ops = [], before = [], key = "";
    var F = K.frame(el, ctx, {
      title: "Directory admin", cls: "da-box",
      body: '<div class="da-cols"><div class="da-tree"><input data-r="find" placeholder="Find a user, group or computer" style="width:100%"><div data-r="tree"></div></div><div class="da-main">' +
        '<div class="tl-tabs"><button type="button" data-t="obj" class="on">Object</button><button type="button" data-t="gp">Group Policy</button><button type="button" data-t="rs">Resulting policy</button><button type="button" data-t="log">Change log</button><button type="button" data-t="rk">Recheck paths</button></div>' +
        '<div data-r="obj"></div><div data-r="gp" hidden></div><div data-r="rs" hidden></div><div data-r="log" hidden></div><div data-r="rk" hidden></div></div></div>',
      actions: '<button type="button" class="btn dark" data-r="done">Save my changes</button><button type="button" class="btn" data-r="dl">Download the change events</button>',
      showLabel: "Show the recorded fix",
      show: function (a) { F.msg("Recorded fix: disabled " + (a.disabled || []).join(", ") + (a.removed && a.removed.length ? "; removed " + a.removed.join(", ") : "") + (a.usb_scope ? "; USB block " + a.usb_scope : "")); }
    });
    function opt(v, t, on) { return '<option value="' + K.esc(v) + '"' + (on ? " selected" : "") + ">" + K.esc(t == null ? v : t) + "</option>"; }
    function ouOpts(cur, noCont) { return Object.keys(dir.ous).filter(function (d) { return !noCont || !dir.ous[d].container; }).sort(function (a, b) { return chain(dir, a).map(short).join("/") < chain(dir, b).map(short).join("/") ? -1 : 1; }).map(function (d) { return opt(d, chain(dir, d).map(short).join(" / "), d === cur); }).join(""); }
    function share() { if (key) K.shared("directory", key, { events: dir.log, edges: edgesNow(dir), ops: ops }); }
    function run(a, o) {
      var k = a + JSON.stringify(o), r = act(dir, a, o, !!warned[k]);
      if (r.warn) warned[k] = 1;
      if (r.ok) { delete warned[k]; ops.push({ a: a, o: o }); F.remember({ ops: ops }); share(); }
      F.msg(r.msg, !r.ok);
      drawTree(); draw();
      return r;
    }
    function pick(k, n) {
      sel = { k: k, n: n }; show("obj");
      if (k === "u" && dir.users[n]) { var u = dir.users[n], d = direct(dir, n), all = memberOf(dir, n).filter(function (g) { return d.indexOf(g) < 0; }); F.msg(n + ": " + (u.enabled ? "enabled" : "disabled") + ", member of " + (d.join(", ") || "no groups") + (all.length ? "; through nesting " + all.join(", ") : "") + "."); }
      else if (k === "g" && dir.groups[n]) F.msg(n + ": " + dir.groups[n].scope + " group, " + people(dir, n).length + " people in it counting nested groups.");
      else if (k === "c" && dir.computers[n]) F.msg(n + ": in " + short(dir.computers[n].ou) + ", gets " + (rsop(dir, dir.computers[n].ou, "C").order.map(function (x) { return x.gpo; }).join(", ") || "no GPOs") + ".");
    }
    function item(k, n) {
      var off = k === "u" && !dir.users[n].enabled;
      return '<button type="button" class="da-o' + (sel && sel.k === k && sel.n === n ? " on" : "") + '" data-o="' + k + ":" + K.esc(n) + '"><span class="da-k">' + { u: "user", g: "group", c: "pc" }[k] + "</span> " + '<span class="' + (off ? "da-off" : "") + '">' + K.esc(n) + "</span></button>";
    }
    function drawTree() {
      var q = (F.r("find").value || "").trim().toLowerCase();
      if (q) {
        var hits = [];
        ["u", "g", "c"].forEach(function (k) { var m = { u: dir.users, g: dir.groups, c: dir.computers }[k]; Object.keys(m).sort().forEach(function (n) { var x = m[n]; if ((n + " " + (x.full || "") + " " + (x.title || "") + " " + (x.dept || "")).toLowerCase().indexOf(q) >= 0) hits.push(item(k, n)); }); });
        F.r("tree").innerHTML = hits.join("") || "<p>Nothing matches.</p>";
        return;
      }
      function kids(dn) { return Object.keys(dir.ous).filter(function (d) { return parent(d) === dn; }).sort(); }
      function node(dn) {
        var o = dir.ous[dn];
        return "<details open><summary><b>" + K.esc(short(dn)) + "</b>" + (o.gpos.length ? ' <small class="da-gp">' + K.esc(o.gpos.join(", ")) + "</small>" : "") + "</summary>" + kids(dn).map(node).join("") +
          Object.keys(dir.users).filter(function (u) { return dir.users[u].ou === dn; }).sort().map(function (u) { return item("u", u); }).join("") +
          Object.keys(dir.computers).filter(function (c) { return dir.computers[c].ou === dn; }).sort().map(function (c) { return item("c", c); }).join("") + "</details>";
      }
      F.r("tree").innerHTML = node(dir.root) + "<details><summary><b>Groups</b></summary>" + Object.keys(dir.groups).sort().map(function (g) { return item("g", g); }).join("") + "</details>";
    }
    function row(a, b) { return "<tr><th>" + a + "</th><td>" + b + "</td></tr>"; }
    function drawObj() {
      var h = "";
      if (!sel) h = "<p>Pick a user, group or computer in the tree, or type in the find box.</p>";
      else if (sel.k === "u" && dir.users[sel.n]) {
        var u = dir.users[sel.n], d = direct(dir, sel.n), nest = memberOf(dir, sel.n).filter(function (g) { return d.indexOf(g) < 0; }), sv = dir.svc[sel.n];
        h = '<table class="tl-table">' + row("Account", "<b>" + K.esc(u.name) + "</b> " + K.esc(u.full)) + row("Title", K.esc(u.dept + ", " + u.title)) + row("OU", K.esc(chain(dir, u.ou).map(short).join(" / "))) +
          row("Enabled", u.enabled ? "yes" : '<span class="da-warn">no (disabled)</span>') + row("Last logon", K.esc(u.last || "-")) + row("Password last set", K.esc(u.pwd || "-") + (u.must ? " (must change at next sign-in)" : "")) +
          row("Manager", K.esc(u.manager || "-")) + (u.leaving ? row("Leaving on", '<span class="da-warn">' + K.esc(u.leaving) + "</span>") : "") + (sv ? row("Used by", K.esc(sv.used_by)) : "") +
          row("Member of", d.map(function (g) { return K.esc(g) + ' <button type="button" class="btn" data-a="remove" data-g="' + K.esc(g) + '">Remove</button>'; }).join("<br>") || "-") +
          row("Through nesting", K.esc(nest.join(", ") || "-")) + "</table>" +
          '<div class="tl-row"><button type="button" class="btn" data-a="' + (u.enabled ? "disable" : "enable") + '">' + (u.enabled ? "Disable" : "Enable") + '</button><button type="button" class="btn" data-a="reset">Reset password</button><button type="button" class="btn" data-a="delete">Delete</button></div>' +
          '<div class="tl-row"><label>Add to group <select data-r="addg">' + Object.keys(dir.groups).sort().filter(function (g) { return d.indexOf(g) < 0; }).map(function (g) { return opt(g); }).join("") + '</select></label><button type="button" class="btn" data-a="add">Add</button></div>' +
          '<div class="tl-row"><label>Move to <select data-r="mvou">' + ouOpts(u.ou) + '</select></label><button type="button" class="btn" data-a="move">Move</button></div>';
      } else if (sel.k === "g" && dir.groups[sel.n]) {
        var g = dir.groups[sel.n];
        h = '<table class="tl-table">' + row("Group", "<b>" + K.esc(g.name) + "</b>" + (g.note ? " <small>" + K.esc(g.note) + "</small>" : "")) + row("Scope", K.esc(g.scope) + (g["protected"] || g.name === ADMIN ? " <small>(protected, Tier 0)</small>" : "")) +
          row("Members", g.members.map(function (m) { return K.esc(m) + (dir.groups[m] ? " <small>(group)</small>" : dir.users[m] && !dir.users[m].enabled ? " <small>(disabled)</small>" : "") + ' <button type="button" class="btn" data-a="remove" data-m="' + K.esc(m) + '">Remove</button>'; }).join("<br>") || "-") +
          row("Inside", K.esc(memberOf(dir, g.name).join(", ") || "-")) + row("People, counting nested", K.esc(people(dir, g.name).join(", ") || "-")) + "</table>" +
          '<div class="tl-row"><label>Add member <select data-r="addm">' + Object.keys(dir.users).sort().concat(Object.keys(dir.groups).sort()).filter(function (m) { return m !== g.name && g.members.indexOf(m) < 0; }).map(function (m) { return opt(m); }).join("") + '</select></label><button type="button" class="btn" data-a="addm">Add</button></div>';
      } else if (sel.k === "c" && dir.computers[sel.n]) {
        var c = dir.computers[sel.n], r = rsop(dir, c.ou, "C");
        h = '<table class="tl-table">' + row("Computer", "<b>" + K.esc(c.name) + "</b> " + K.esc(c.os)) + (c.note ? row("Note", K.esc(c.note)) : "") + row("OU", K.esc(chain(dir, c.ou).map(short).join(" / "))) +
          row("GPOs in order", r.order.map(function (x) { return K.esc(x.gpo) + " <small>at " + K.esc(short(x.at)) + (dir.gpos[x.gpo].enforced ? ", enforced" : "") + "</small>"; }).join("<br>") || "-") + "</table>" +
          '<div class="tl-row"><label>Move to <select data-r="mvou">' + ouOpts(c.ou) + '</select></label><button type="button" class="btn" data-a="move">Move</button></div>';
      } else h = "<p>That object is gone.</p>";
      F.r("obj").innerHTML = h;
    }
    var gsel = "";
    function drawGp() {
      var names = Object.keys(dir.gpos).sort();
      if (!gsel || !dir.gpos[gsel]) gsel = names[0] || "";
      var G = dir.gpos[gsel], cur = F.r("set") ? F.r("set").value : "usball";
      var s = SET[cur] || SETTINGS[0];
      F.r("gp").innerHTML = '<div class="tl-row"><label>GPO <select data-r="gpo">' + names.map(function (n) { return opt(n, n, n === gsel); }).join("") + '</select></label><label>New GPO <input data-r="gname" placeholder="Engineering USB block"></label><button type="button" class="btn" data-r="gnew">Create</button></div>' +
        (G ? "<p>Linked at: " + (linkedAt(dir, gsel).map(function (d) { return K.esc(short(d)); }).join(", ") || "nowhere") + ". " + (G.enforced ? "<b>Enforced.</b>" : "Not enforced.") + "</p>" +
          '<table class="tl-table"><tr><th>Area</th><th>Setting</th><th>Applies to</th><th>Value</th></tr>' + (Object.keys(G.settings).map(function (k) { var x = SET[k]; return x ? "<tr><td>" + K.esc(x.area) + "</td><td>" + K.esc(x.name) + "</td><td>" + (x.scope === "C" ? "Computer" : "User") + "</td><td>" + K.esc(G.settings[k]) + "</td></tr>" : ""; }).join("") || '<tr><td colspan="4">No settings yet.</td></tr>') + "</table>" +
          '<div class="tl-row"><label>Setting <select data-r="set">' + SETTINGS.map(function (x) { return opt(x.id, x.area + ": " + x.name, x.id === s.id); }).join("") + '</select></label><label>Value <select data-r="val">' + s.values.map(function (v) { return opt(v, v, G.settings[s.id] === v); }).join("") + '</select></label><button type="button" class="btn" data-r="apply">Apply</button></div>' +
          '<div class="tl-row"><label>OU <select data-r="lou">' + ouOpts("", false) + '</select></label><button type="button" class="btn" data-r="link">Link here</button><button type="button" class="btn" data-r="unlink">Unlink</button><button type="button" class="btn" data-r="enf">' + (G.enforced ? "Stop enforcing" : "Enforce") + "</button></div>" +
          "<p><small>Order: domain first, then each OU from the top down; the later one wins. An enforced GPO wins over everything below it. Computer settings follow the computer's OU, user settings the user's OU.</small></p>" : "<p>No GPOs yet.</p>");
    }
    function drawRs() {
      var cs = Object.keys(dir.computers).sort(), us = Object.keys(dir.users).sort(), c = F.r("rc") ? F.r("rc").value : cs[0], u = F.r("ru") ? F.r("ru").value : us[0];
      var h = '<div class="tl-row"><label>Computer <select data-r="rc">' + cs.map(function (x) { return opt(x, x, x === c); }).join("") + '</select></label><label>User <select data-r="ru">' + us.map(function (x) { return opt(x, x, x === u); }).join("") + '</select></label><button type="button" class="btn dark" data-r="rsgo">Show resulting policy</button></div>';
      F.r("rs").innerHTML = h + '<div data-r="rsout"></div>';
    }
    function rsTable(title, r) {
      return "<h4>" + title + "</h4>" + (r.settings.length ? '<table class="tl-table"><tr><th>Setting</th><th>Value</th><th>Winning GPO</th><th>Linked at</th></tr>' + r.settings.map(function (x) { return "<tr><td>" + K.esc(x.area + ": " + x.name) + "</td><td><b>" + K.esc(x.value) + "</b></td><td>" + K.esc(x.gpo) + (x.enforced ? " (enforced)" : "") + "</td><td>" + K.esc(short(x.at)) + "</td></tr>"; }).join("") + "</table>" : "<p>Nothing configured.</p>");
    }
    function drawLog() {
      F.r("log").innerHTML = dir.log.length ? '<table class="tl-table"><tr><th>Time (UTC)</th><th>Event</th><th>What</th><th>Details</th></tr>' + dir.log.map(function (e) { var d = e.Data; return "<tr><td>" + K.esc(e.TimeCreated) + "</td><td>" + e.EventID + "</td><td>" + K.esc(TEXT[e.EventID][0]) + "</td><td><small>" + K.esc(Object.keys(d).filter(function (k) { return !/^Subject/.test(k); }).map(function (k) { return k + "=" + d[k]; }).join(", ")) + "</small></td></tr>"; }).join("") + "</table>" +
        "<p><small>Each change writes this event on " + K.esc(dir.dc + "." + dir.domain) + ". The SIEM and the Event viewer read them as Security log lines; download them as JSON lines.</small></p>" : "<p>No changes yet. Each change you make writes the Windows event it would on the domain controller (4725 disabled, 4728 member added, 5136 GPO link...).</p>";
    }
    function drawRk() {
      var us = Object.keys(dir.users).filter(function (u) { return dir.users[u].enabled; }).sort(), now = reach(dir), f = F.r("from") ? F.r("from").value : (us.indexOf("k.das") >= 0 ? "k.das" : us[0]);
      F.r("rk").innerHTML = "<p>People outside the admin team who can reach " + ADMIN + ": at the start <b>" + before.length + "</b>" + (before.length ? " (" + K.esc(before.join(", ")) + ")" : "") + ", now <b>" + now.length + "</b>" + (now.length ? " (" + K.esc(now.join(", ")) + ")" : "") + ".</p>" +
        '<div class="tl-row"><label>Start from <select data-r="from">' + us.map(function (x) { return opt(x, x, x === f); }).join("") + '</select></label><button type="button" class="btn dark" data-r="recheck">Recheck the path</button><button type="button" class="btn" data-r="openid">Open Identity and access</button></div><div data-r="rkout"></div>';
    }
    function show(t) {
      tab = t;
      el.querySelectorAll(".tl-tabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
      ["obj", "gp", "rs", "log", "rk"].forEach(function (k) { F.r(k).hidden = k !== t; });
      draw();
    }
    function draw() { if (!dir) return; if (tab === "obj") drawObj(); else if (tab === "gp") drawGp(); else if (tab === "rs") drawRs(); else if (tab === "log") drawLog(); else drawRk(); F.note(Object.keys(dir.users).length + " users, " + Object.keys(dir.groups).length + " groups, " + Object.keys(dir.computers).length + " computers, " + Object.keys(dir.gpos).length + " GPOs in " + dir.domain + (dir.log.length ? "; " + dir.log.length + " changes" : "")); }

    el.querySelector(".tl-tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b && dir) show(b.getAttribute("data-t")); });
    F.r("find").addEventListener("input", function () { if (dir) drawTree(); });
    F.r("find").addEventListener("keydown", function (e) { if (e.key !== "Enter" || !dir) return; var b = F.r("tree").querySelector("[data-o]"); if (b) b.click(); });
    el.addEventListener("change", function (e) { var r = e.target.getAttribute && e.target.getAttribute("data-r"); if (r === "gpo") { gsel = e.target.value; drawGp(); } else if (r === "set") drawGp(); });
    el.addEventListener("click", function (e) {
      if (!dir) return;
      var o = e.target.closest("[data-o]"), a = e.target.closest("[data-a]"), id = e.target.getAttribute && e.target.getAttribute("data-r");
      if (o && el.contains(o)) { var p = o.getAttribute("data-o"); pick(p.slice(0, 1), p.slice(2)); drawTree(); return; }
      if (a && sel) {
        var x = a.getAttribute("data-a");
        if (x === "disable" || x === "enable" || x === "reset" || x === "delete") run(x, { user: sel.n });
        else if (x === "add") run("add", { group: F.r("addg").value, member: sel.n });
        else if (x === "addm") run("add", { group: sel.n, member: F.r("addm").value });
        else if (x === "remove") run("remove", sel.k === "g" ? { group: sel.n, member: a.getAttribute("data-m") } : { group: a.getAttribute("data-g"), member: sel.n });
        else if (x === "move") run("move", { name: sel.n, ou: F.r("mvou").value });
        return;
      }
      if (id === "gnew") { var nm = F.r("gname").value.trim(), r = run("gponew", { gpo: nm }); if (r.ok) { gsel = nm; drawGp(); } }
      else if (id === "apply") run("gposet", { gpo: gsel, setting: F.r("set").value, value: F.r("val").value });
      else if (id === "link" || id === "unlink") run(id, { gpo: gsel, ou: F.r("lou").value });
      else if (id === "enf") run("enforce", { gpo: gsel });
      else if (id === "rsgo") {
        var c = F.r("rc").value, u = F.r("ru").value, rc = rsop(dir, dir.computers[c].ou, "C"), ru = rsop(dir, dir.users[u].ou, "U"), usb = rc.settings.filter(function (s) { return s.id === "usball"; })[0];
        F.r("rsout").innerHTML = rsTable("Computer settings for " + K.esc(c), rc) + rsTable("User settings for " + K.esc(u), ru);
        F.msg("Resulting policy for " + c + " and " + u + ": " + rc.settings.length + " computer and " + ru.settings.length + " user settings. Removable storage on " + c + ": " + (usb ? usb.value + " (from " + usb.gpo + ")" : "not configured, so allowed") + ".");
      } else if (id === "recheck") {
        var f = F.r("from").value, ps = pathsFor(dir, f), old = pathsFor(dir, f, dir.edges);
        F.r("rkout").innerHTML = (ps.length ? ps.map(function (p, i) { return '<div class="da-path"><b>Path ' + (i + 1) + "</b>, " + (p.length - 1) + " steps:<ol>" + p.slice(1).map(function (s) { return "<li>" + K.esc(s.why) + "</li>"; }).join("") + "</ol></div>"; }).join("") : "<p>No path from " + K.esc(f) + " to " + ADMIN + " now.</p>");
        F.msg(f + ": " + old.length + " path" + (old.length === 1 ? "" : "s") + " to " + ADMIN + " before your changes, " + ps.length + " now." + (old.length && !ps.length ? " Closed." : ps.length ? " Break one step of the path that is left." : ""));
      } else if (id === "openid") {
        var D = global.AayatDesk;
        F.msg(D && D.run && D.run("tool-identity", {}) ? "Opened Identity and access. It reads the case files; this tab shows the paths after your changes." : "Open Identity and access from the Security engineer programs.");
      } else if (id === "dl") {
        K.download("Security-directory-changes.jsonl", dir.log.map(function (x) { return JSON.stringify(x); }).join("\n") + (dir.log.length ? "\n" : ""), "application/x-ndjson");
      } else if (id === "done") {
        var st = state();
        F.msg("Saved " + ops.length + " changes: " + st.disabled.length + " disabled, " + st.removed.length + " memberships removed; USB block " + st.usb_scope + "; " + st.da_paths.length + " people outside the admin team still reach " + ADMIN + ".");
        F.ready(st, "Directory admin: " + ops.length + " changes" + (st.disabled.length ? ", disabled " + st.disabled.join(", ") : "") + (st.removed.length ? ", removed " + st.removed.join(", ") : "") + ", USB block " + st.usb_scope);
      }
    });
    function state() {
      var disabled = [], removed = [], added = [];
      ops.forEach(function (x) {
        if (x.a === "disable") disabled.push(x.o.user);
        if (x.a === "enable") disabled = disabled.filter(function (u) { return u !== x.o.user; });
        if (x.a === "remove") removed.push(x.o.group + "|" + x.o.member);
        if (x.a === "add") added.push(x.o.group + "|" + x.o.member);
      });
      return { disabled: uniq(disabled), removed: uniq(removed), added: uniq(added), reset: uniq(ops.filter(function (x) { return x.a === "reset"; }).map(function (x) { return x.o.user; })),
        gpos: Object.keys(dir.gpos).reduce(function (m, g) { m[g] = linkedAt(dir, g).map(short); return m; }, {}), usb: blocked(dir), usb_scope: usbVerdict(dir),
        da_paths: reach(dir), events: dir.log.map(function (e) { return e.EventID; }), blank: ["disabled"] };
    }

    F.note("Loading…");
    F.files().then(function (fs) {
      files = K.textFiles(fs);
      dir = load(files);
      if (!dir.found) { F.note(""); F.msg("No directory in this case. Directory admin reads identity\\users.csv, ad_edges.csv and directory.json; try the insider case or its practice bench."); dir = null; return; }
      key = K.caseKey(files);
      before = reach(dir);
      var sv = (F.saved && F.saved.ops) || [];
      sv.forEach(function (x) { if (act(dir, x.a, x.o, true).ok) ops.push(x); });
      drawTree();
      var st = ctx.state || {}, first = st.user || st.q || "";
      if (first && kindOf(dir, first)) pick(kindOf(dir, first), first); else show("obj");
      drawTree();
    }).catch(function (e) { F.note(""); F.msg("The files didn't load.", true); });
  }

  global.AayatTools.register({ id: "directory", title: "Directory admin", console: true, group: "Security engineer", mount: mount, settings: SETTINGS, load: load, act: act, rsop: rsop, memberOf: memberOf, people: people, edgesNow: edgesNow, reach: reach, blocked: blocked, usbVerdict: usbVerdict, chain: chain });
})(window);
