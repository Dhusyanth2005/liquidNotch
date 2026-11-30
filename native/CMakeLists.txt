cmake_minimum_required(VERSION 3.15)
project(liquidnotch_native)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Node addon API headers
execute_process(
  COMMAND node -p "require('node-addon-api').include"
  OUTPUT_VARIABLE NAPI_INCLUDE_DIR
  OUTPUT_STRIP_TRAILING_WHITESPACE
)
string(REPLACE "\"" "" NAPI_INCLUDE_DIR ${NAPI_INCLUDE_DIR})

include_directories(${NAPI_INCLUDE_DIR})

add_library(liquidnotch_native SHARED
  src/addon.cpp
  src/taskbar_manager.cpp
  src/media_session.cpp
  src/system_controls.cpp
  src/window_hook.cpp
  src/utils.cpp
)

set_target_properties(liquidnotch_native PROPERTIES PREFIX "" SUFFIX ".node")
target_compile_definitions(liquidnotch_native PRIVATE NAPI_DISABLE_CPP_EXCEPTIONS WIN32_LEAN_AND_MEAN UNICODE _UNICODE)
target_link_libraries(liquidnotch_native winmm ole32 oleaut32 WindowsApp WlanApi Bthprops Dxva2)
