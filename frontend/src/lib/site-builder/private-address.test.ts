import { describe, expect, test } from "bun:test";
import { isPrivateAddress } from "./private-address";

describe("isPrivateAddress", () => {
  test("rede interna, loopback e reservados não podem ser buscados", () => {
    for (const ip of [
      "127.0.0.1",
      "10.0.0.5",
      "172.16.3.1",
      "192.168.1.10",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
    ])
      expect(isPrivateAddress(ip)).toBe(true);
  });

  test("IPs públicos podem", () => {
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"])
      expect(isPrivateAddress(ip)).toBe(false);
  });
});
