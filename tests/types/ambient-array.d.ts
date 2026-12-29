/** Some consumers deliberately narrow Array.isArray to unknown[], not any[]. */
interface ArrayConstructor {
  isArray(argument: unknown): argument is unknown[];
}
