import NewPollForm from "./NewPollForm";

export default function NewPollPage() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
        New poll
      </h1>
      <p className="mb-6 text-sm text-neutral-500 dark:text-neutral-400">
        The defaults (Mon–Sun, 9am–9pm, hourly blocks) work for most polls — adjust only if you need to.
      </p>
      <NewPollForm />
    </div>
  );
}
