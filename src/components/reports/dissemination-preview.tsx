import type { JSONContent } from "@tiptap/react";
export function Node({ node }: { node: JSONContent }) {
  const children = node.content?.map((n, i) => <Node key={i} node={n} />);
  if (node.text) return <>{node.text}</>;
  switch (node.type) {
    case "heading":
      return node.attrs?.level === 1 ? (
        <h1>{children}</h1>
      ) : node.attrs?.level === 2 ? (
        <h2>{children}</h2>
      ) : (
        <h3>{children}</h3>
      );
    case "paragraph":
      return <p>{children}</p>;
    case "table":
      return (
        <table>
          <tbody>{children}</tbody>
        </table>
      );
    case "tableRow":
      return <tr>{children}</tr>;
    case "tableHeader":
      return <th>{children}</th>;
    case "tableCell":
      return <td>{children}</td>;
    case "bulletList":
      return <ul>{children}</ul>;
    case "orderedList":
      return <ol>{children}</ol>;
    case "listItem":
      return <li>{children}</li>;
    case "blockquote":
      return <blockquote>{children}</blockquote>;
    case "codeBlock":
      return <pre>{children}</pre>;
    case "hardBreak":
      return <br />;
    default:
      return <>{children}</>;
  }
}
