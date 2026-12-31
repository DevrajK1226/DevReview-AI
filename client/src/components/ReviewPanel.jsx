const colors = { critical: 'border-red-700', high: 'border-orange-600', medium: 'border-yellow-500', low: 'border-slate-400' };

export default function ReviewPanel({ result, onSelect }) {
  const { review, issues } = result;
  return (
    <section className="mt-6">
      <h2 className="text-xl font-semibold">Score: {review.score}/100</h2>
      <p>{review.summary}</p>
      <p className="text-sm">Time: {review.complexity.time} · Space: {review.complexity.space}</p>
      {issues.length === 0 && <p className="mt-3">No issues reported. This does not prove the code is correct.</p>}
      <ul className="mt-3 space-y-3">
        {issues.map((issue) => (
          <li key={issue._id} className={`border-l-4 pl-3 ${colors[issue.severity]}`}>
            <button className="font-semibold underline" onClick={() => onSelect(issue.startLine)}>
              Line {issue.startLine}: {issue.title}
            </button>
            <p className="text-sm">{issue.severity} · {issue.category} · {issue.source}</p>
            <p>{issue.explanation}</p>
            {issue.suggestedFix && <p><strong>Fix:</strong> {issue.suggestedFix}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
