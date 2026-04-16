import { beforeEach, describe, expect, it, vi } from "vitest";

vi.unmock("../../src/utils/serverVersionUtils");

import { addSpanNote } from "../../src/spans/addSpanNote";

// Create mock POST function
const mockPOST = vi.fn();

describe("addSpanNote", () => {
  beforeEach(() => {
    // Clear all mocks before each test
    vi.clearAllMocks();
    // Reset default mock behavior
    mockPOST.mockResolvedValue({
      data: {
        data: { id: "test-note-id-1" },
      },
      error: null,
    });
  });

  function makeClient() {
    return {
      getServerVersion: async () => [14, 5, 0] as [number, number, number],
      POST: mockPOST,
    };
  }

  it("should add a span note", async () => {
    const result = await addSpanNote({
      client: makeClient() as never,
      spanNote: {
        spanId: "123abc",
        note: "This is a test note",
      },
    });

    expect(result).toEqual({ id: "test-note-id-1" });
  });

  it("should trim span ID", async () => {
    await addSpanNote({
      client: makeClient() as never,
      spanNote: {
        spanId: "  123abc  ",
        note: "This is a test note",
      },
    });

    expect(mockPOST).toHaveBeenCalledWith("/v1/span_notes", {
      body: {
        data: {
          span_id: "123abc",
          note: "This is a test note",
        },
      },
    });
  });

  it("should throw error when API returns error", async () => {
    mockPOST.mockResolvedValueOnce({
      data: undefined,
      error: "Span not found",
    });

    await expect(
      addSpanNote({
        client: makeClient() as never,
        spanNote: {
          spanId: "nonexistent",
          note: "This will fail",
        },
      })
    ).rejects.toThrow("Failed to add span note: Span not found");
  });

  it("should throw error when no data is returned", async () => {
    mockPOST.mockResolvedValueOnce({
      data: undefined,
      error: undefined,
    });

    await expect(
      addSpanNote({
        client: makeClient() as never,
        spanNote: {
          spanId: "123abc",
          note: "This will fail",
        },
      })
    ).rejects.toThrow("Failed to add span note: no data returned");
  });

  it("should fail fast on older Phoenix servers", async () => {
    const guardedPOST = vi.fn();
    const mockClient = {
      getServerVersion: async () => [12, 20, 0] as [number, number, number],
      POST: guardedPOST,
    };

    await expect(
      addSpanNote({
        client: mockClient as never,
        spanNote: {
          spanId: "123abc",
          note: "This is a test note",
        },
      })
    ).rejects.toThrow(/requires Phoenix server >= 12\.21\.0/);

    expect(guardedPOST).not.toHaveBeenCalled();
  });
});
