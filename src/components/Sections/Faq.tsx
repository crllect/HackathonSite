import { createSignal, For, onCleanup, onMount, Show, type Component } from "solid-js";
import { faqs } from "~/content";
import styles from "./Sections.module.css";

const reserveTallestAnswer = (list: HTMLElement) => {
  list.style.minHeight = "";
  list.classList.add(styles.measuring);
  const collapsed = list.offsetHeight;
  const tallest = Math.max(0, ...[...list.querySelectorAll<HTMLElement>("[data-answer]")].map((answer) => answer.scrollHeight));
  list.classList.remove(styles.measuring);
  list.style.minHeight = `${collapsed + tallest}px`;
};

export const Faq: Component = () => {
  let list!: HTMLDivElement;
  const [open, setOpen] = createSignal<number>();

  onMount(() => {
    let frame = 0;
    let width = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => reserveTallestAnswer(list));
    });
    observer.observe(list);
    document.fonts?.ready.then(() => reserveTallestAnswer(list));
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
                onClick={() => setOpen(expanded() ? undefined : index())}
              >
                {item.question}
                <span class={styles.toggle} aria-hidden="true" />
              </button>
              <div id={id} class={styles.answer} role="region" aria-hidden={!expanded()} inert={!expanded()}>
                <div class={styles.answerBody} data-answer>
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
