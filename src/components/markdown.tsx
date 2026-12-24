import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { splitMentions } from "@/lib/mentions";
import { DELETED_USER } from "@/lib/task-rules";
import type { Person } from "@/server/data/membership";

const components: Components = {
  // The page has its own headings, so these start two levels down.
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h4>{children}</h4>,
  h3: ({ children }) => <h5>{children}</h5>,
  h4: ({ children }) => <h6>{children}</h6>,
  h5: ({ children }) => <h6>{children}</h6>,
  a: ({ href, children }) => (
    <a href={href} rel="noopener noreferrer nofollow">
      {children}
    </a>
  ),
  // These scroll sideways when they're wide, which takes focus by keyboard.
  pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
  table: ({ children }) => <table tabIndex={0}>{children}</table>,
  // The box of an item in a list of things to do, which can't be changed here.
  input: ({ checked }) => (
    <input
      type="checkbox"
      checked={checked}
      disabled
      aria-label={checked ? "Done" : "Not done"}
    />
  ),
  // Loading a picture from elsewhere would tell its owner who reads the Task.
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      <a href={src} rel="noopener noreferrer nofollow">
        {alt || src}
      </a>
    ) : null,
};

/** The parts of remark's tree that matter here. */
type Node = {
  type: string;
  value?: string;
  children?: Node[];
  data?: object;
};

/** Puts names in place of the ids in all text, also in code. */
function showMentions(node: Node, nameOf: (id: string) => string) {
  if (node.type !== "text" && node.value) {
    node.value = splitMentions(node.value)
      .map((part) => ("text" in part ? part.text : nameOf(part.userId)))
      .join("");
  }
  node.children = node.children?.flatMap((child): Node[] => {
    if (child.type !== "text") {
      showMentions(child, nameOf);
      return [child];
    }
    return splitMentions(child.value ?? "").map((part) =>
      "text" in part
        ? { type: "text", value: part.text }
        : {
            type: "mention",
            data: { hName: "span", hProperties: { className: "mention" } },
            children: [{ type: "text", value: nameOf(part.userId) }],
          },
    );
  });
}

/**
 * Shows markdown that a Member wrote. HTML in it is shown as text, and links
 * can't run scripts: react-markdown only allows safe addresses.
 */
export function Markdown({
  children,
  people = [],
}: {
  children: string;
  /** Those who may be mentioned in it, with their current names. */
  people?: Person[];
}) {
  const showNames = () => (tree: Node) => {
    showMentions(tree, (id) => {
      const person = people.find(({ userId }) => userId === id);
      return `@${person?.name ?? DELETED_USER}`;
    });
  };

  return (
    <div className="markdown break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, showNames]}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
