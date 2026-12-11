"use strict";

const form = document.getElementById("form");
const input = document.getElementById("input");
const message = document.getElementById("message");
const pool = document.getElementById("pool"); 
const field = document.getElementById("field");
const output = document.getElementById("output");

const DRAG_THRESHOLD = 5;

function isNumber(word) {
    return /^\d+([.,]\d+)?$/.test(word);
}

function startsWithCapital(word) {
    const first = word[0];
    return first !== first.toLowerCase();
}

function parse(text) {
    const words = text
        .split(/[-–—]/)         
        .map((w) => w.trim())
        .filter((w) => w !== "");

    const lower = [];
    const upper = [];
    const numbers = [];

    for (const word of words) {
        if (isNumber(word)) numbers.push(word);
        else if (startsWithCapital(word)) upper.push(word);
        else lower.push(word);
    }

    const byAlphabet = (a, b) => a.localeCompare(b, "ru");
    lower.sort(byAlphabet);
    upper.sort(byAlphabet);
    numbers.sort((a, b) => parseFloat(a.replace(",", ".")) - parseFloat(b.replace(",", ".")));

    const result = {};
    lower.forEach((w, i) => (result["a" + (i + 1)] = w));
    upper.forEach((w, i) => (result["b" + (i + 1)] = w));
    numbers.forEach((w, i) => (result["n" + (i + 1)] = w));
    return result;
}

function randomColor() {
    const hue = Math.floor(Math.random() * 360);
    return `hsl(${hue}, 80%, 60%)`;
}

function createWord(key, value, order) {
    const element = document.createElement("div");
    element.className = "word";
    element.textContent = key + " " + value;
    element.dataset.word = value;
    element.dataset.order = order;     
    element.dataset.color = randomColor();
    element.style.background = element.dataset.color;
    element.addEventListener("pointerdown", onPointerDown);
    return element;
}

form.addEventListener("submit", (event) => {
    event.preventDefault();

    pool.innerHTML = "";
    field.innerHTML = "";
    output.innerHTML = "";

    const data = parse(input.value);
    const keys = Object.keys(data);

    if (keys.length === 0) {
        message.textContent = "Введите хотя бы одно слово.";
        return;
    }
    message.textContent = "";

    keys.forEach((key, index) => {
        pool.append(createWord(key, data[key], index));
    });
});

function putInPool(element) {
    element.style.left = "";
    element.style.top = "";
    element.style.background = element.dataset.color;

    const order = Number(element.dataset.order);
    const next = [...pool.children].find((el) => Number(el.dataset.order) > order);
    pool.insertBefore(element, next || null);
}

function clamp(value) {
    return Math.min(1, Math.max(0, value));
}

function applyPosition(element) {
    const freeX = Math.max(0, field.clientWidth - element.offsetWidth);
    const freeY = Math.max(0, field.clientHeight - element.offsetHeight);
    element.style.left = Number(element.dataset.fx) * freeX + "px";
    element.style.top = Number(element.dataset.fy) * freeY + "px";
}

function putInField(element, left, top) {
    element.style.background = "";
    field.append(element);       

    const rect = field.getBoundingClientRect();
    const freeX = field.clientWidth - element.offsetWidth;
    const freeY = field.clientHeight - element.offsetHeight;
    const x = left - rect.left - field.clientLeft;
    const y = top - rect.top - field.clientTop;

    element.dataset.fx = freeX > 0 ? clamp(x / freeX) : 0;
    element.dataset.fy = freeY > 0 ? clamp(y / freeY) : 0;
    applyPosition(element);
}

function repositionAll() {
    for (const element of field.children) applyPosition(element);
}

new ResizeObserver(repositionAll).observe(field);

function showWord(element) {
    const span = document.createElement("span");
    span.textContent = element.dataset.word + " ";
    span.style.color = element.dataset.color;
    output.append(span);
}

let drag = null;

function isInside(box, x, y) {
    const r = box.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

function onPointerDown(event) {
    if (event.button !== 0 || drag) return;
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();

    drag = {
        element,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        shiftX: event.clientX - rect.left,
        shiftY: event.clientY - rect.top,
        from: element.parentElement,
        fromRect: rect,
        moved: false,
    };

    element.setPointerCapture(event.pointerId);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onPointerUp);
    element.addEventListener("pointercancel", onPointerCancel);
}

function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { element } = drag;

    if (!drag.moved) {
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;

        drag.moved = true;
        element.style.width = drag.fromRect.width + "px";
        element.classList.add("dragging");
    }

    element.style.left = event.clientX - drag.shiftX + "px";
    element.style.top = event.clientY - drag.shiftY + "px";
}

function finishDrag() {
    const { element } = drag;
    element.removeEventListener("pointermove", onPointerMove);
    element.removeEventListener("pointerup", onPointerUp);
    element.removeEventListener("pointercancel", onPointerCancel);
    element.classList.remove("dragging");
    element.style.width = "";
    drag = null;
}

function returnBack() {
    const { element, from, fromRect } = drag;
    finishDrag();
    if (from === field) putInField(element, fromRect.left, fromRect.top);
    else putInPool(element);
}

function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { element } = drag;

    if (!drag.moved) {
        if (drag.from === field) showWord(element);
        finishDrag();
        return;
    }

    const x = event.clientX;
    const y = event.clientY;
    const left = x - drag.shiftX;
    const top = y - drag.shiftY;

    if (isInside(field, x, y) {
        finishDrag();
        putInField(element, left, top);
    } else if (isInside(pool, x, y) || isInside(pool.parentElement, x, y)) {
        finishDrag();
        putInPool(element);
    } else {
        returnBack();
    }
}

function onPointerCancel(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.moved) returnBack();
    else finishDrag();
}
