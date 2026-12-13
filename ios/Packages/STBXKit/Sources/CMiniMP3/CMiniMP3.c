// minimp3.h: https://github.com/lieff/minimp3, public domain (CC0).
// sha256 eb4b44812cfe77a358aa1820462cc877473a8d97206009ebecd18b60a123875a
#include <stdlib.h>
#define MINIMP3_IMPLEMENTATION
#include "minimp3.h"
#include "CMiniMP3.h"

struct stbx_mpeg_decoder { mp3dec_t state; };

stbx_mpeg_decoder *stbx_mpeg_create(void) {
    stbx_mpeg_decoder *decoder = malloc(sizeof(stbx_mpeg_decoder));
    if (decoder) mp3dec_init(&decoder->state);
    return decoder;
}

void stbx_mpeg_destroy(stbx_mpeg_decoder *decoder) { free(decoder); }

int stbx_mpeg_decode(stbx_mpeg_decoder *decoder, const uint8_t *frame, int length, int16_t *pcm) {
    mp3dec_frame_info_t info;
    return mp3dec_decode_frame(&decoder->state, frame, length, pcm, &info);
}
