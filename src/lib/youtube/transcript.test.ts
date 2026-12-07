import { beforeEach, describe, expect, it, vi } from "vitest";
import { YoutubeTranscript } from "youtube-transcript";
import { fetchVideoTranscriptForImport } from "./transcript";

const { transcribeVideo } = vi.hoisted(() => ({ transcribeVideo: vi.fn() }));
vi.mock("./speech-to-text", () => ({ transcribeVideo }));

const videoId = "abcdefghijk";
const cues = [{ text: "Hello", start: 2, end: 5 }];
const captions = vi.spyOn(YoutubeTranscript, "fetchTranscript");

beforeEach(() => vi.resetAllMocks());

describe("YouTube import transcript", () => {
  it("uses available captions without calling speech-to-text", async () => {
    captions.mockResolvedValue([{ text: "Hello", offset: 2, duration: 3, lang: "en" }]);
    await expect(fetchVideoTranscriptForImport(videoId)).resolves.toEqual({
      cues,
      transcriptSource: "captions",
    });
    expect(transcribeVideo).not.toHaveBeenCalled();
  });

  it("transcribes audio when the caption lookup fails or returns empty", async () => {
    captions.mockRejectedValueOnce(new Error("No transcripts are available"));
    captions.mockResolvedValueOnce([]);
    transcribeVideo.mockResolvedValue(cues);
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(fetchVideoTranscriptForImport(videoId)).resolves.toEqual({
        cues,
        transcriptSource: "speech_to_text",
      });
    }
    expect(transcribeVideo).toHaveBeenCalledTimes(2);
    expect(transcribeVideo).toHaveBeenCalledWith(videoId);
  });
});
