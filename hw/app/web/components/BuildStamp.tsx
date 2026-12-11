// Footer on every page: STUDENT_TAG · AI_MODE · short commit · server UTC time · (GPU) VAST_INSTANCE_ID.
export default function BuildStamp() {
  const tag = process.env.STUDENT_TAG ?? '';
  const mode = process.env.AI_MODE ?? 'mock';
  const commit = (process.env.GIT_COMMIT || process.env.COMMIT_SHA || 'nogit').slice(0, 7);
  const utc = new Date().toISOString();
  const vast = process.env.VAST_INSTANCE_ID ?? '';
  const parts = [tag, mode, commit, utc];
  if (mode === 'gpu' && vast) parts.push(vast);
  return (
    <footer
      className="stamp"
      data-testid="build-stamp"
      data-student-tag={tag}
      data-ai-mode={mode}
      data-commit={commit}
      data-time-utc={utc}
      data-vast-instance-id={vast}
    >
      {parts.join(' · ')}
    </footer>
  );
}
