defmodule FirefliesWeb.FirefliesLive do
  use FirefliesWeb, :live_view

  def mount(_params, _session, socket) do
    {:ok, socket}
  end
end
