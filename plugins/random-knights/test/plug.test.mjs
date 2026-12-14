// `aieds plug`: reads a Shelly plug on the home network and sums a run's energy.
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

import { choosePlug, findPlugs, lanHosts, parseCsv, readPlug, summarize, toRow } from "../scripts/plug.mjs";

function fakePlug() {
  const server = http.createServer((req, res) => {
    if (req.url === "/shelly") return res.end(JSON.stringify({ name: "Shelly PC", model: "S4PL-00116US", gen: 4 }));
    if (req.url === "/rpc/Switch.GetStatus?id=0") {
      return res.end(JSON.stringify({ id: 0, output: true, apower: 123.4, voltage: 120.1, current: 1.05, aenergy: { total: 456.7 } }));
    }
    res.statusCode = 404;
    res.end();
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r(server)));
}

test("readPlug: watts, volts, amps and total Wh from Switch.GetStatus", async () => {
  const server = await fakePlug();
  try {
    const r = await readPlug(`127.0.0.1:${server.address().port}`);
    assert.deepEqual(r, { watts: 123.4, volts: 120.1, amps: 1.05, totalWh: 456.7 });
  } finally {
    server.close();
  }
});

test("findPlugs: keeps the address that answers /shelly as Gen2+", async () => {
  const server = await fakePlug();
  try {
    const host = `127.0.0.1:${server.address().port}`;
    const found = await findPlugs([host, "127.0.0.1:1"]);
    assert.deepEqual(found, [{ ip: host, name: "Shelly PC", model: "S4PL-00116US" }]);
  } finally {
    server.close();
  }
});

test("lanHosts: only private IPv4 networks, 254 addresses each", () => {
  const hosts = lanHosts({
    eth: [{ family: "IPv4", address: "192.168.1.23", internal: false }],
    lo: [{ family: "IPv4", address: "127.0.0.1", internal: true }],
    pub: [{ family: "IPv4", address: "8.8.8.8", internal: false }],
  });
  assert.equal(hosts.length, 254);
  assert.equal(hosts[0], "192.168.1.1");
  assert.equal(hosts[253], "192.168.1.254");
});

test("choosePlug: one plug, a name, none, or too many", () => {
  const a = { ip: "10.0.0.5", name: "Shelly PC", model: "m" };
  const b = { ip: "10.0.0.6", name: "Shelly TV", model: "m" };
  assert.deepEqual(choosePlug([a]), { ip: "10.0.0.5" });
  assert.deepEqual(choosePlug([a, b], "shelly tv"), { ip: "10.0.0.6" });
  assert.match(choosePlug([]).error, /no Shelly plug/);
  assert.match(choosePlug([a, b]).error, /more than one/);
});

test("summarize: energy, energy above idle and peak between two times", () => {
  const t0 = Date.parse("2026-12-14T15:00:00Z");
  let csv = "time_utc,watts,volts,amps,total_wh\n";
  for (let i = 0; i < 10; i++) csv += toRow(new Date(t0 - (10 - i) * 1000), { watts: 50, volts: "", amps: "", totalWh: "" });
  csv += toRow(new Date(t0), { watts: 150, volts: "", amps: "", totalWh: "" });
  csv += toRow(new Date(t0 + 3600000), { watts: 150, volts: "", amps: "", totalWh: "" });
  const s = summarize(parseCsv(csv), t0, t0 + 3600000);
  assert.deepEqual(s, { readings: 2, wh: 150, aboveIdleWh: 100, idleW: 50, peakW: 150 });
});
