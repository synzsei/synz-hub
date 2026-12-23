import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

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
  // Loading a picture from elsewhere would tell its owner who reads the Task.
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      <a href={src} rel="noopener noreferrer nofollow">
        {alt || src}
      </a>
    ) : null,
};

/**
 * Shows markdown that a Member wrote. HTML in it is shown as text, and links
 * can't run scripts: react-markdown only allows safe addresses.
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="markdown break-words">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
