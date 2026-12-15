"""Synthetic Python fixture for the code renderer. It counts words in a fixed sentence.

Nothing runs this file in the tests. It exists only to test syntax colours.
"""

import logging
from collections import Counter
from dataclasses import dataclass

logger = logging.getLogger(__name__)

SAMPLE_TEXT = "the viewer shows the file and the viewer frees the memory"


@dataclass(frozen=True)
class WordCount:
    """One word and how many times it occurs."""

    word: str
    count: int


def top_words(text: str, limit: int = 3) -> list[WordCount]:
    """Return the most common words of the text.

    @param text - the text; an empty text gives an empty list.
    @param limit - the most words to return.
    @returns the words, most common first.
    @throws ValueError when limit is less than 1.
    @complexity O(n) time and space for n words.
    """
    try:
        if limit < 1:
            raise ValueError(f"limit must be 1 or more, got {limit}")
        words = text.split()
        if not words:
            logger.warning("top_words received empty text")
            return []
        result = [WordCount(word, count) for word, count in Counter(words).most_common(limit)]
        logger.info("top_words finished words=%d returned=%d", len(words), len(result))
        return result
    except Exception:
        logger.error("top_words failed limit=%s", limit)
        raise


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    for entry in top_words(SAMPLE_TEXT):
        logger.info("%s=%d", entry.word, entry.count)
