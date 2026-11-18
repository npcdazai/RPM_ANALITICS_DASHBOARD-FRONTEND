export default function DataTable({ columns, data, maxHeight = 400 }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto" style={{ maxHeight }}>
        <table className="w-full">
          <thead className="sticky top-0 z-10">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="table-header">{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.map((row, i) => (
              <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                {columns.map((col) => (
                  <td key={col.key} className="table-cell">
                    {col.render ? col.render(row[col.key], row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
