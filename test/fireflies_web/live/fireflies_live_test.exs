defmodule FirefliesWeb.FirefliesLiveTest do
  use FirefliesWeb.ConnCase

  import Phoenix.LiveViewTest

  test "mounts at root path", %{conn: conn} do
    {:ok, _view, html} = live(conn, "/")
    assert html =~ "fireflies-canvas"
  end
end
