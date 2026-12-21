import { chromium } from "playwright-core";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createApp } from "../server/app.js";
import { seedDemo } from "../server/seed.js";

let database, server, browser, page;
const errors = [];
const button = (name, root = page) =>
  root.getByRole("button", { name, exact: true });
const heading = (name) =>
  page.getByRole("heading", { name, exact: true }).first().waitFor();
const label = (name) => page.getByLabel(name, { exact: true });
async function screenshot(name) {
  if (!process.env.SCREENSHOTS) return;
  await mkdir("docs/images", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({
    path: "docs/images/" + name + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
async function checkWidth() {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    "Page has horizontal overflow",
  );
}
try {
  database = await MongoMemoryServer.create();
  await mongoose.connect(database.getUri());
  await seedDemo();
  const app = createApp({
    secret: randomUUID(),
    demo: true,
    register: true,
    secure: false,
  });
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => {
    console.error(error);
    errors.push(error.message);
  });
  await page.goto(url);
  await heading("Welcome back");
  await screenshot("sign-in");
  await button("Explore demo").click();
  await heading("Dashboard");
  await page.locator(".chart .recharts-area-curve").first().waitFor();
  await screenshot("dashboard");
  await checkWidth();
  await label("Trend period").selectOption("30");
  await button("Active alerts").click();
  await page
    .getByRole("dialog")
    .getByText("Delayed payment confirmations")
    .click();
  await heading("Incident timeline");
  await screenshot("timeline");
  await page.goto(url + "/status");
  await heading("System status");
  await screenshot("status");
  await page.getByRole("link", { name: "Workspace" }).click();
  await heading("Dashboard");
  await page.getByRole("link", { name: "Services", exact: true }).click();
  await button("Add service").click();
  await label("Service name").fill("Browser service");
  await button("Add service", page.getByRole("dialog")).click();
  await heading("Browser service");
  await button("Edit Browser service").click();
  await label("Service name").fill("Web service");
  await button("Save changes").click();
  await heading("Web service");
  await page
    .getByRole("link", { name: /Incidents/ })
    .first()
    .click();
  await button("New incident").click();
  await label("Incident title").fill("Browser test incident");
  await label("Internal description").fill("Hidden investigation");
  await page
    .getByRole("combobox", { name: "Affected service" })
    .selectOption({ label: "Web service" });
  await page
    .getByRole("dialog")
    .getByRole("combobox", { name: "Priority" })
    .selectOption("P1");
  await page
    .getByRole("combobox", { name: "Assignee" })
    .selectOption({ label: "Maya Chen" });
  await button("Create incident").click();
  await heading("Browser test incident");
  await button("Edit incident").click();
  await label("Incident title").fill("Checkout failing");
  await button("Save changes").click();
  await heading("Checkout failing");
  await label("Investigation update").fill("Team-only notes");
  await button("Post update").click();
  await page.getByText("Team-only notes", { exact: true }).waitFor();
  await label("Investigation update").fill("Fix in progress");
  await label("Publish this note on the status page").check();
  await button("Mark identified").click();
  await button("Mark monitoring").waitFor();
  const visitor = await browser.newPage();
  visitor.setDefaultTimeout(7000);
  await visitor.goto(url + "/status");
  await visitor.getByText("Fix in progress", { exact: true }).waitFor();
  assert.doesNotMatch(
    await visitor.locator("body").innerText(),
    /Team-only notes|Hidden investigation|Maya Chen/,
  );
  await button("Mark monitoring").click();
  await button("Mark resolved").click();
  await page.getByText("Status changed to Resolved.").waitFor();
  await page.getByRole("navigation").getByText("History").click();
  await label("Filter incidents").fill("Checkout failing");
  await page.getByText("Checkout failing").waitFor();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("searchbox").fill("502");
  await page
    .getByRole("dialog")
    .getByText(/Intermittent 502/)
    .click();
  await heading("Incident timeline");
  await page.setViewportSize({ width: 390, height: 844 });
  await checkWidth();
  await button("Open navigation").click();
  await page.getByRole("navigation").getByText("Dashboard").click();
  await heading("Dashboard");
  await checkWidth();
  await screenshot("mobile");
  await button("Open navigation").click();
  await button("Sign out").click();
  await button("Create account").click();
  await label("Full name").fill("Browser Tester");
  await label("Email address").fill("test@example.com");
  await label("Password").fill("Example1234");
  await button("Create account").click();
  await heading("Dashboard");
  await button("Open navigation").click();
  await button("Sign out").click();
  await label("Email address").fill("test@example.com");
  await label("Password").fill("Example1234");
  await button("Sign in").click();
  await heading("Dashboard");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(url + "/status");
  await heading("System status");
  assert.deepEqual(errors, []);
  console.log("Browser workflow passed on desktop and mobile.");
} catch (error) {
  if (page && !page.isClosed()) {
    await mkdir("test-results", { recursive: true });
    await page.screenshot({ path: "test-results/failure.png", fullPage: true });
  }
  throw error;
} finally {
  await browser?.close();
  server?.close();
  await mongoose.disconnect();
  await database?.stop();
}
