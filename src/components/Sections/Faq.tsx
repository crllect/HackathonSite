import { createSignal, For, onCleanup, onMount, Show, type Component } from "solid-js";
import { faqs } from "~/content";
import styles from "./Sections.module.scss";

const fitTallestAnswer = (list: HTMLElement) => {
  const tallest = Math.max(0, ...[...list.querySelectorAll<HTMLElement>("[data-answer]")].map((answer) => answer.scrollHeight));
  list.style.setProperty("--answer-room", `${tallest}px`);
};

export const Faq: Component = () => {
  let list!: HTMLDivElement;
  const [open, setOpen] = createSignal(0);

  onMount(() => {
    let frame = 0;
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitTallestAnswer(list));
    });
    observer.observe(list);
    fitTallestAnswer(list);
    document.fonts?.ready.then(() => fitTallestAnswer(list));
    onCleanup(() => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    });
  });

  return (
    <div ref={list} class={styles.faq}>
      <For each={faqs}>
        {(item, index) => {
          const expanded = () => open() === index();
          const id = `faq-answer-${index()}`;
          return (
            <div class={styles.question} classList={{ [styles.open]: expanded() }}>
              <button
                type="button"
                class={styles.ask}
                aria-expanded={expanded()}
                aria-controls={id}
                onClick={() => setOpen(index())}
              >
                {item.question}
                <span class={styles.toggle} aria-hidden="true" />
              </button>
              <div id={id} class={styles.answer} role="region" aria-hidden={!expanded()} inert={!expanded()}>
                <div data-answer>
                  <p>
                    {item.answer}
                    <Show when={item.link}>
                      {(link) => (
                        <>
                          {" "}
                          <a href={link().href}>{link().label}</a>
                        </>
                      )}
                    </Show>
                  </p>
                </div>
              </div>
            </div>
          );
        }}
      </For>
    </div>
  );
};
