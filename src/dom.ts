type Child = Node | string | number | null | undefined | false

type Attrs = Record<string, unknown>

/** Tiny element builder. `on*` keys become listeners, everything else attributes. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false || value === null) continue
    if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value as EventListener)
    } else if (key === 'class') {
      node.className = String(value)
    } else {
      node.setAttribute(key, value === true ? '' : String(value))
    }
  }
  append(node, children)
  return node
}

export function append(parent: Node, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue
    parent.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)))
  }
}

/** Restarts a CSS animation driven by a data attribute. */
export function replay(node: HTMLElement, attr: string, value: string): void {
  node.removeAttribute(attr)
  void node.offsetWidth
  node.setAttribute(attr, value)
}
