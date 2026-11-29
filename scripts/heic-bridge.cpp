// Minimal decoder bridge. No upstream JS display callbacks or Embind.
#include <libheif/heif.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <limits.h>
static constexpr uint64_t MAX_PIXELS = 16000000;
static constexpr uint32_t MAX_INPUT = 32u * 1024u * 1024u;
struct Result { uint32_t ptr, width, height, count, stage, code, subcode; };
static_assert(sizeof(Result)==28, "WASM result layout");
static bool valid_size(int w,int h) {
  return w>0 && h>0 && uint64_t(w)*uint64_t(h)<=MAX_PIXELS;
}
extern "C" uint32_t reel_heif_version() { return heif_get_version_number(); }
extern "C" int reel_decode(const uint8_t* input,uint32_t size,Result* out) {
  if(!out) return -1;
  memset(out,0,sizeof(*out));
  if(!input || !size || size>MAX_INPUT) { out->stage=1; return -1; }
  heif_context* ctx=nullptr;
  heif_image_handle* handle=nullptr;
  heif_image* image=nullptr;
  uint8_t* pixels=nullptr;
  bool initialized=false;
  int ret=-1;
  auto check=[&](heif_error e,uint32_t stage) {
    if(e.code==heif_error_Ok) return true;
    out->stage=stage;out->code=uint32_t(e.code);out->subcode=uint32_t(e.subcode);return false;
  };
  do {
    if(!check(heif_init(nullptr),2)) break;
    initialized=true;
    ctx=heif_context_alloc();
    if(!ctx){out->stage=3;break;}
    auto* limits=heif_context_get_security_limits(ctx);
    if(!limits){out->stage=3;break;}
    // Retain every other upstream safety limit. Narrow the pixel and memory budgets.
    if(!limits->max_image_size_pixels || limits->max_image_size_pixels>MAX_PIXELS)limits->max_image_size_pixels=MAX_PIXELS;
    const uint64_t cap=384ull*1024*1024;
    if(!limits->max_total_memory || limits->max_total_memory>cap)limits->max_total_memory=cap;
    heif_context_set_max_decoding_threads(ctx,0);
    if(!check(heif_context_read_from_memory_without_copy(ctx,input,size,nullptr),4))break;
    int count=heif_context_get_number_of_top_level_images(ctx);
    if(count<1){out->stage=5;break;}
    if(!check(heif_context_get_primary_image_handle(ctx,&handle),5)||!handle)break;
    if(!valid_size(heif_image_handle_get_width(handle),heif_image_handle_get_height(handle))){out->stage=6;break;}
    if(!check(heif_decode_image(handle,&image,heif_colorspace_RGB,heif_chroma_interleaved_RGBA,nullptr),7)||!image)break;
    // The signalled item dimensions are not necessarily the actual decoded plane dimensions.
    int w=heif_image_get_width(image,heif_channel_interleaved),h=heif_image_get_height(image,heif_channel_interleaved);
    size_t stride=0;
    const uint8_t* src=heif_image_get_plane_readonly2(image,heif_channel_interleaved,&stride);
    if(!valid_size(w,h)||!src||stride<size_t(w)*4||stride>SIZE_MAX/size_t(h)){out->stage=8;break;}
    size_t row=size_t(w)*4,bytes=row*size_t(h);
    pixels=static_cast<uint8_t*>(malloc(bytes));
    if(!pixels){out->stage=9;break;}
    for(int y=0;y<h;y++)memcpy(pixels+size_t(y)*row,src+size_t(y)*stride,row);
    out->ptr=static_cast<uint32_t>(reinterpret_cast<uintptr_t>(pixels));out->width=w;out->height=h;out->count=count;
    pixels=nullptr;ret=0;
  }while(false);
  free(pixels);
  if(image)heif_image_release(image);
  if(handle)heif_image_handle_release(handle);
  if(ctx)heif_context_free(ctx);
  if(initialized)heif_deinit();
  return ret;
}
