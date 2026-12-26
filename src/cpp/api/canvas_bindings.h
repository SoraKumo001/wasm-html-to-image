#ifndef HTML_TO_IMAGE_CANVAS_BINDINGS_H
#define HTML_TO_IMAGE_CANVAS_BINDINGS_H

#include <emscripten/bind.h>
#include <emscripten/val.h>

#include "canvas_api.h"

class ImageConverterInstance;
class SatoruInstance;

bool canvas_resize_val(CanvasInstance* inst, int width, int height);
int canvas_get_width_val(CanvasInstance* inst);
int canvas_get_height_val(CanvasInstance* inst);
bool canvas_exec_batch_val(CanvasInstance* inst, emscripten::val ops_val,
                           emscripten::val args_val, emscripten::val strings_val);
bool canvas_draw_image_bytes_val(CanvasInstance* inst, emscripten::val data, double sx, double sy,
                                 double sw, double sh, double dx, double dy, double dw, double dh,
                                 bool has_src_rect);
bool canvas_draw_converter_val(CanvasInstance* inst, ImageConverterInstance* src, int frame_index,
                               double sx, double sy, double sw, double sh, double dx, double dy,
                               double dw, double dh, bool has_src_rect);
bool canvas_draw_canvas_val(CanvasInstance* inst, CanvasInstance* src, double sx, double sy,
                            double sw, double sh, double dx, double dy, double dw, double dh,
                            bool has_src_rect);
emscripten::val canvas_get_image_data_val(CanvasInstance* inst, int x, int y, int width,
                                          int height);
bool canvas_put_image_data_val(CanvasInstance* inst, emscripten::val rgba_data, int x, int y,
                               int width, int height);
bool canvas_put_image_data_dirty_val(CanvasInstance* inst, emscripten::val rgba_data, int x, int y,
                                     int width, int height, int dirty_x, int dirty_y, int dirty_w,
                                     int dirty_h);
bool canvas_to_converter_val(CanvasInstance* inst, ImageConverterInstance* dst);
bool canvas_append_to_converter_val(CanvasInstance* inst, ImageConverterInstance* dst,
                                    int duration_ms);
bool canvas_to_satoru_image_val(CanvasInstance* inst, SatoruInstance* dst, std::string name);
emscripten::val canvas_encode_val(CanvasInstance* inst, int format, float quality, int speed);
bool canvas_load_font_val(CanvasInstance* inst, std::string name, emscripten::val data);
emscripten::val canvas_measure_text_val(CanvasInstance* inst, std::string text);
bool canvas_set_pattern_bytes_val(CanvasInstance* inst, bool is_stroke, emscripten::val data,
                                  int repeat_mode, emscripten::val matrix_val);
bool canvas_set_pattern_canvas_val(CanvasInstance* inst, bool is_stroke, CanvasInstance* src,
                                   int repeat_mode, emscripten::val matrix_val);
emscripten::val canvas_get_transform_val(CanvasInstance* inst);
bool canvas_is_point_in_path_val(CanvasInstance* inst, double x, double y, int fill_rule);
bool canvas_is_point_in_stroke_val(CanvasInstance* inst, double x, double y);

#endif  // HTML_TO_IMAGE_CANVAS_BINDINGS_H
