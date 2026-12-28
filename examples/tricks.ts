import { SharpyTricks } from '@sharpichka/sdk/tricks';

/** The desktop-issued config object is given by the user to the local game adapter. */
export function startLocalTelemetry(temporaryConfig: unknown) {
  const tricks = new SharpyTricks(temporaryConfig);
  return tricks;
}
