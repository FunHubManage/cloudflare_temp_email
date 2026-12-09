import assert from "node:assert/strict";
import test from "node:test";

import {
    MAX_SEND_ATTACHMENT_BYTES,
    normalizeSendAttachments,
    toSendboxAttachments,
} from "./send_attachments.ts";

const msgs = {
    AttachmentTooManyMsg: "tooMany",
    AttachmentInvalidNameMsg: "badName",
    AttachmentInvalidTypeMsg: "badType",
    AttachmentTooLargeMsg: "tooLarge",
    AttachmentInvalidContentMsg: "badContent",
};
const normalize = (input) => normalizeSendAttachments(input, msgs);
const file = (overrides = {}) => ({
    filename: "report.pdf", mimeType: "application/pdf", content: "SGVsbG8=", ...overrides,
});

test("attachments stay optional", () => {
    assert.equal(normalize(undefined), undefined);
    assert.equal(normalize(null), undefined);
    assert.equal(normalize([]), undefined);
});

test("valid attachment keeps filename, MIME type and base64 content", () => {
    assert.deepEqual(normalize([file()]), [file()]);
});

test("accepts contentType/type aliases and falls back to octet-stream", () => {
    assert.equal(normalize([{ filename: "a.txt", contentType: "text/plain", content: "QQ==" }])[0].mimeType, "text/plain");
    assert.equal(normalize([{ filename: "a.txt", type: "text/plain", content: "QQ==" }])[0].mimeType, "text/plain");
    assert.equal(normalize([{ filename: "a.bin", content: "QQ==" }])[0].mimeType, "application/octet-stream");
});

test("drops unknown fields such as remote paths", () => {
    const [normalized] = normalize([file({ path: "https://example.com/x", contentId: "cid" })]);
    assert.deepEqual(Object.keys(normalized).sort(), ["content", "filename", "mimeType"]);
});

test("rejects non-array input and more than ten files", () => {
    assert.throws(() => normalize({}), /tooMany/);
    assert.throws(() => normalize(Array(11).fill(file())), /tooMany/);
});

test("rejects unsafe filenames", () => {
    for (const filename of ["", "   ", "../a.txt", "a\\b.txt", 'a".txt', "a\r\nBcc: x.txt", "x".repeat(181), 5]) {
        assert.throws(() => normalize([file({ filename })]), /badName/, String(filename));
    }
});

test("rejects MIME type header injection", () => {
    for (const mimeType of ["text/plain\r\nBcc: a@b.c", "text", "text/plain; name=x", 5]) {
        assert.throws(() => normalize([file({ mimeType })]), /badType/, String(mimeType));
    }
});

test("rejects malformed or non-canonical base64", () => {
    for (const content of ["", "SGVsbG8", "SGVs*G8=", "SG=sbG8=", "QR==", "QUJ=", 5, "=AAA"]) {
        assert.throws(() => normalize([file({ content })]), /badContent/, String(content));
    }
});

test("accepts exactly 3 MiB in total and rejects anything above", () => {
    const full = "A".repeat(MAX_SEND_ATTACHMENT_BYTES / 3 * 4);
    assert.equal(normalize([file({ content: full })]).length, 1);
    assert.throws(() => normalize([file({ content: full }), file({ content: "QQ==" })]), /tooLarge/);
    assert.throws(() => normalize([file({ content: full + "AAAA" })]), /tooLarge/);
});

test("sendbox keeps attachment metadata but never the bytes", () => {
    assert.deepEqual(toSendboxAttachments(normalize([file()])), [
        { filename: "report.pdf", mimeType: "application/pdf", size: 5 },
    ]);
    assert.equal(toSendboxAttachments(undefined), undefined);
});
