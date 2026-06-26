import type { ReelDoc, Element } from './types.ts';

type OpSuccess = { ok: true; doc: ReelDoc };
type OpFailure = { ok: false; error: string };
type OpResult = OpSuccess | OpFailure;

export function addElement(doc: ReelDoc, element: Element): OpResult {
  if (doc.elements.some(e => e.id === element.id)) {
    return { ok: false, error: `Element ${element.id} already exists` };
  }
  return {
    ok: true,
    doc: {
      ...doc,
      elements: [...doc.elements, element],
      updated: new Date().toISOString(),
    },
  };
}

export function updateElement(
  doc: ReelDoc,
  elementId: string,
  patch: Partial<Element>,
): OpResult {
  const idx = doc.elements.findIndex(e => e.id === elementId);
  if (idx === -1) {
    return { ok: false, error: `Element ${elementId} not found` };
  }
  const updated = { ...doc.elements[idx], ...patch } as Element;
  return {
    ok: true,
    doc: {
      ...doc,
      elements: doc.elements.map((e, i) => (i === idx ? updated : e)),
      updated: new Date().toISOString(),
    },
  };
}

export function deleteElement(doc: ReelDoc, elementId: string): OpResult {
  const idx = doc.elements.findIndex(e => e.id === elementId);
  if (idx === -1) {
    return { ok: false, error: `Element ${elementId} not found` };
  }
  return {
    ok: true,
    doc: {
      ...doc,
      elements: doc.elements.filter((_, i) => i !== idx),
      updated: new Date().toISOString(),
    },
  };
}
