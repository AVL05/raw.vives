import assert from "node:assert/strict";
import test from "node:test";
import { guardHashScroll } from "@/lib/archive/hash-scroll-guard";

function fakeInput() {
  const target = new EventTarget();
  const listeners = new Map<string, number>();
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  return {
    target: {
      addEventListener: (type: string, fn: EventListenerOrEventListenerObject, options?: AddEventListenerOptions | boolean) => {
        listeners.set(type, (listeners.get(type) ?? 0) + 1);
        add(type, fn, options);
      },
      removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        listeners.set(type, (listeners.get(type) ?? 0) - 1);
        remove(type, fn);
      },
      dispatchEvent: target.dispatchEvent.bind(target),
    },
    active: () => [...listeners.values()].reduce((sum, count) => sum + count, 0),
  };
}

test("swallows only the router's hash scroll, once, then restores the element", () => {
  const calls: string[] = [];
  const element = { scrollIntoView: () => calls.push("native") };
  const input = fakeInput();
  guardHashScroll(element, input.target);

  element.scrollIntoView();
  assert.deepEqual(calls, [], "the late router call is swallowed");
  assert.equal(input.active(), 0, "listeners are gone once the call was consumed");

  element.scrollIntoView();
  assert.deepEqual(calls, ["native"], "later calls reach the element's own method again");
});

test("an element without an own scrollIntoView gets the prototype method back", () => {
  const prototype = { scrollIntoView: () => "proto" };
  const element = Object.create(prototype) as typeof prototype;
  const release = guardHashScroll(element, fakeInput().target);
  assert.equal(Object.hasOwn(element, "scrollIntoView"), true);
  release();
  assert.equal(Object.hasOwn(element, "scrollIntoView"), false);
  assert.equal(element.scrollIntoView(), "proto");
});

test("visitor input releases the guard and removes every listener", () => {
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    const calls: string[] = [];
    const element = { scrollIntoView: () => calls.push("native") };
    const input = fakeInput();
    guardHashScroll(element, input.target);
    assert.equal(input.active(), 4);
    input.target.dispatchEvent(new Event(type));
    assert.equal(input.active(), 0, `${type} removed the listeners`);
    element.scrollIntoView();
    assert.deepEqual(calls, ["native"], `${type} restored the method`);
  }
});

test("releasing is idempotent and never touches scrolling itself", () => {
  const element = { scrollIntoView: () => undefined };
  const input = fakeInput();
  const release = guardHashScroll(element, input.target);
  release();
  release();
  assert.equal(input.active(), 0);
});
