import type { TheoryBlock } from "~/types";

export function TheoryBlocks({ blocks }: { blocks: TheoryBlock[] }) {
  return (
    <div className="theory-blocks">
      {blocks.map((block, index) => {
        if (block.type === "text") {
          return (
            <p key={index} className="theory-text">
              {block.ru}
            </p>
          );
        }

        if (block.type === "tip") {
          return (
            <div key={index} className="theory-tip">
              {block.title ? <div className="theory-tip-title">{block.title}</div> : null}
              <p>{block.ru}</p>
            </div>
          );
        }

        return (
          <div key={index} className="theory-table-wrap">
            {block.title ? <div className="theory-table-title">{block.title}</div> : null}
            <div className="theory-table-scroll">
              <table className="theory-table">
                <thead>
                  <tr>
                    {block.columns.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
