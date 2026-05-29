defmodule FirefliesWeb.FirefliesLiveTest do
  use FirefliesWeb.ConnCase

  import Phoenix.LiveViewTest

  test "mounts at root path", %{conn: conn} do
    {:ok, _view, html} = live(conn, "/")
    assert html =~ "fireflies-canvas"
  end

  test "mounts with default param data attributes", %{conn: conn} do
    {:ok, _view, html} = live(conn, "/")
    assert html =~ ~s(data-population="80")
    assert html =~ ~s(data-period="1500")
    assert html =~ ~s(data-coupling="5")
    assert html =~ ~s(data-flash-radius="120")
  end

  test "renders controls showing default values", %{conn: conn} do
    {:ok, _view, html} = live(conn, "/")
    assert html =~ "<strong>80</strong>"
    assert html =~ ~s(value="80")
  end

  test "update-params event updates displayed controls", %{conn: conn} do
    {:ok, view, _html} = live(conn, "/")

    html =
      render_change(view, "update-params", %{
        "population" => "150",
        "period" => "2000",
        "coupling" => "10",
        "flash_radius" => "200"
      })

    assert html =~ "<strong>150</strong>"
    assert html =~ "<strong>2000ms</strong>"
    assert html =~ ~s(value="150")
  end
end
