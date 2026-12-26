#include "canvas_bindings.h"

#include <cstdint>
#include <string>
#include <vector>

#include "converter_api.h"
#include "satoru_bindings.h"

using namespace emscripten;

namespace {

static std::vector<double> val_to_double_vector(val data) {
    if (data.isUndefined() || data.isNull()) return {};
    unsigned len = data["length"].isUndefined() ? 0 : data["length"].as<unsigned>();
    std::vector<double> vec(len);
    if (len > 0) {
        val memoryView = val(typed_memory_view(len, vec.data()));
        memoryView.call<void>("set", data);
    }
    return vec;
}

}  // namespace

bool canvas_resize_val(CanvasInstance* inst, int width, int height) {
    return inst && inst->resize(width, height);
}

int canvas_get_width_val(CanvasInstance* inst) { return inst ? inst->width() : 0; }

int canvas_get_height_val(CanvasInstance* inst) { return inst ? inst->height() : 0; }

bool canvas_exec_batch_val(CanvasInstance* inst, val ops_val, val args_val, val strings_val) {
    if (!inst) return false;
    std::vector<uint8_t> ops = val_to_vector(ops_val);
    if (ops.empty()) return true;
    std::vector<double> args = val_to_double_vector(args_val);
    std::vector<std::string> strings;
    if (!strings_val.isUndefined() && !strings_val.isNull()) {
        strings = vecFromJSArray<std::string>(strings_val);
    }
    return inst->exec_batch(ops.data(), ops.size(), args.data(), args.size(), strings);
}

bool canvas_draw_image_bytes_val(CanvasInstance* inst, val data, double sx, double sy, double sw,
                                 double sh, double dx, double dy, double dw, double dh,
                                 bool has_src_rect) {
    if (!inst || data.isUndefined() || data.isNull()) return false;
    std::vector<uint8_t> vec = val_to_vector(data);
    if (vec.empty()) return false;
    return inst->draw_image_bytes(vec.data(), vec.size(), sx, sy, sw, sh, dx, dy, dw, dh,
                                  has_src_rect);
}

bool canvas_draw_converter_val(CanvasInstance* inst, ImageConverterInstance* src, int frame_index,
                               double sx, double sy, double sw, double sh, double dx, double dy,
                               double dw, double dh, bool has_src_rect) {
    if (!inst || !src) return false;
    return inst->draw_converter(src, frame_index, sx, sy, sw, sh, dx, dy, dw, dh, has_src_rect);
}

bool canvas_draw_canvas_val(CanvasInstance* inst, CanvasInstance* src, double sx, double sy,
                            double sw, double sh, double dx, double dy, double dw, double dh,
                            bool has_src_rect) {
    if (!inst || !src) return false;
    return inst->draw_canvas(src, sx, sy, sw, sh, dx, dy, dw, dh, has_src_rect);
}

val canvas_get_image_data_val(CanvasInstance* inst, int x, int y, int width, int height) {
    if (!inst) return val::null();
    std::vector<uint8_t> rgba;
    if (!inst->get_image_data(x, y, width, height, rgba)) return val::null();
    return val::global("Uint8Array").new_(val(typed_memory_view(rgba.size(), rgba.data())));
}

bool canvas_put_image_data_val(CanvasInstance* inst, val rgba_data, int x, int y, int width,
                               int height) {
    if (!inst || rgba_data.isUndefined() || rgba_data.isNull()) return false;
    std::vector<uint8_t> vec = val_to_vector(rgba_data);
    if (vec.empty()) return false;
    return inst->put_image_data(vec.data(), vec.size(), x, y, width, height);
}

bool canvas_put_image_data_dirty_val(CanvasInstance* inst, val rgba_data, int x, int y, int width,
                                     int height, int dirty_x, int dirty_y, int dirty_w,
                                     int dirty_h) {
    if (!inst || rgba_data.isUndefined() || rgba_data.isNull()) return false;
    std::vector<uint8_t> vec = val_to_vector(rgba_data);
    if (vec.empty()) return false;
    return inst->put_image_data(vec.data(), vec.size(), x, y, width, height, dirty_x, dirty_y,
                                dirty_w, dirty_h, true);
}

bool canvas_to_converter_val(CanvasInstance* inst, ImageConverterInstance* dst) {
    if (!inst || !dst) return false;
    return inst->to_converter(dst);
}

bool canvas_append_to_converter_val(CanvasInstance* inst, ImageConverterInstance* dst,
                                    int duration_ms) {
    if (!inst || !dst) return false;
    return inst->append_to_converter(dst, duration_ms);
}

bool canvas_to_satoru_image_val(CanvasInstance* inst, SatoruInstance* dst, std::string name) {
    if (!inst || !dst) return false;
    return inst->to_satoru_image(dst, name);
}

val canvas_encode_val(CanvasInstance* inst, int format, float quality, int speed) {
    if (!inst) return val::null();
    int size = 0;
    const uint8_t* data = inst->encode((RenderFormat)format, quality, speed, size);
    if (!data || size == 0) return val::null();
    return val(typed_memory_view(size, data));
}

bool canvas_load_font_val(CanvasInstance* inst, std::string name, val data) {
    if (!inst || data.isUndefined() || data.isNull()) return false;
    std::vector<uint8_t> vec = val_to_vector(data);
    if (vec.empty()) return false;
    return inst->load_font(name, vec.data(), vec.size());
}

val canvas_measure_text_val(CanvasInstance* inst, std::string text) {
    if (!inst) return val::null();
    double metrics[7] = {0};
    if (!inst->measure_text(text, metrics)) return val::null();
    val out = val::object();
    out.set("width", metrics[0]);
    out.set("actualBoundingBoxLeft", metrics[1]);
    out.set("actualBoundingBoxRight", metrics[2]);
    out.set("actualBoundingBoxAscent", metrics[3]);
    out.set("actualBoundingBoxDescent", metrics[4]);
    out.set("fontBoundingBoxAscent", metrics[5]);
    out.set("fontBoundingBoxDescent", metrics[6]);
    return out;
}

static bool extract_matrix6(val matrix_val, double out6[6]) {
    if (matrix_val.isUndefined() || matrix_val.isNull()) return false;
    std::vector<double> vec = val_to_double_vector(matrix_val);
    if (vec.size() < 6) return false;
    for (int i = 0; i < 6; ++i) out6[i] = vec[(size_t)i];
    return true;
}

bool canvas_set_pattern_bytes_val(CanvasInstance* inst, bool is_stroke, val data, int repeat_mode,
                                  val matrix_val) {
    if (!inst || data.isUndefined() || data.isNull()) return false;
    std::vector<uint8_t> vec = val_to_vector(data);
    if (vec.empty()) return false;
    double m[6];
    bool has_m = extract_matrix6(matrix_val, m);
    return inst->set_pattern_from_bytes(is_stroke, vec.data(), vec.size(), repeat_mode, m, has_m);
}

bool canvas_set_pattern_canvas_val(CanvasInstance* inst, bool is_stroke, CanvasInstance* src,
                                   int repeat_mode, val matrix_val) {
    if (!inst || !src) return false;
    double m[6];
    bool has_m = extract_matrix6(matrix_val, m);
    return inst->set_pattern_from_canvas(is_stroke, src, repeat_mode, m, has_m);
}

val canvas_get_transform_val(CanvasInstance* inst) {
    double m[6] = {1, 0, 0, 1, 0, 0};
    if (inst) inst->get_transform(m);
    val arr = val::array();
    for (int i = 0; i < 6; ++i) arr.call<void>("push", m[i]);
    return arr;
}

bool canvas_is_point_in_path_val(CanvasInstance* inst, double x, double y, int fill_rule) {
    return inst && inst->is_point_in_path(x, y, fill_rule);
}

bool canvas_is_point_in_stroke_val(CanvasInstance* inst, double x, double y) {
    return inst && inst->is_point_in_stroke(x, y);
}
