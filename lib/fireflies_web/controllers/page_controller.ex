defmodule FirefliesWeb.PageController do
  use FirefliesWeb, :controller

  def home(conn, _params) do
    render(conn, :home)
  end
end
