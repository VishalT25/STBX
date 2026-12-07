#ifndef STBX_CMINIMP3_H
#define STBX_CMINIMP3_H
#include <stdint.h>

/// An MPEG audio (Layer I/II/III) decoder. iOS ships no Layer II decoder of its own.
typedef struct stbx_mpeg_decoder stbx_mpeg_decoder;

stbx_mpeg_decoder *_Nullable stbx_mpeg_create(void);
void stbx_mpeg_destroy(stbx_mpeg_decoder *_Nonnull decoder);

/// Decodes the one frame in `frame`. `pcm` must hold 2304 samples. Returns samples per channel.
int stbx_mpeg_decode(stbx_mpeg_decoder *_Nonnull decoder, const uint8_t *_Nonnull frame, int length, int16_t *_Nonnull pcm);

#endif
