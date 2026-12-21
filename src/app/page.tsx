export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-8">
      <span className="text-xs font-semibold tracking-[0.3em] text-ember-500 uppercase">
        Mica
      </span>
      <h1 className="text-2xl font-semibold text-cream-100">Mica 正在准备中</h1>
      <p className="max-w-md text-center text-sm leading-6 text-graphite-300">
        工程基线已就绪，工作台将在后续任务中逐步接入项目、对话、版本和预览。
      </p>
    </main>
  );
}
