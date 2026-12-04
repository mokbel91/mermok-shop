'use client';

import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

export interface AccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
}

/** Design-system Accordion (PDP details, FAQ, shop filters). */
export function Accordion({ items, defaultOpen = [] }: { items: AccordionItem[]; defaultOpen?: string[] }) {
  const [open, setOpen] = useState<string[]>(defaultOpen);
  const base = useId();
  return (
    <div className="acc">
      {items.map((item) => {
        const isOpen = open.includes(item.id);
        const panelId = `${base}-${item.id}`;
        return (
          <div className="acc-i" key={item.id}>
            <h3 style={{ margin: 0 }}>
              <button
                type="button"
                className="acc-h"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen((o) => (isOpen ? o.filter((x) => x !== item.id) : [...o, item.id]))}
              >
                {item.title}
                <ChevronDown size={18} strokeWidth={1.5} aria-hidden />
              </button>
            </h3>
            <div id={panelId} className="acc-b" hidden={!isOpen}>
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}
