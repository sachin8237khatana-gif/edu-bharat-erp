import assert from "node:assert/strict";
import test from "node:test";
import { cannotSend, channelName, profileLink } from "./social.ts";

test("each place says why a post cannot go", () => {
  assert.equal(cannotSend("instagram", "Hello", false), "Instagram needs a photo.");
  assert.equal(cannotSend("telegram", "क".repeat(1025), true), "Telegram takes 1024 letters with a photo.");
  assert.equal(cannotSend("telegram", "क".repeat(1025), false), "");
  assert.equal(cannotSend("instagram", "#a ".repeat(31), true), "Instagram takes 30 hashtags.");
  assert.equal(cannotSend("facebook", "", true), "");
});

test("a link is kept only when it is on that site", () => {
  assert.equal(profileLink("youtube", "youtube.com/@myschool?x=1"), "https://youtube.com/@myschool");
  assert.equal(profileLink("x", "https://evil.example/x.com/a"), "");
  assert.equal(profileLink("youtube", "javascript:alert(1)"), "");
  assert.equal(profileLink("linkedin", "https://in.linkedin.com/school/a"), "https://in.linkedin.com/school/a");
});

test("a channel is written in any way", () => {
  for (const typed of ["@my_school", "my_school", "https://t.me/my_school", "t.me/s/my_school?before=2"]) assert.equal(channelName(typed), "@my_school");
  assert.equal(channelName("https://t.me/+AbCdEf"), "");
});
