defmodule FirefliesWeb.FirefliesLive do
  use FirefliesWeb, :live_view

  @defaults %{
    population: 80,
    period: 1500,
    coupling: 5,
    flash_radius: 120,
    speed: 25,
    damping: 5
  }

  def mount(_params, _session, socket) do
    {:ok, assign(socket, @defaults)}
  end

  def handle_event("update-params", params, socket) do
    updated = %{
      population: parse_int(params["population"], socket.assigns.population),
      period: parse_int(params["period"], socket.assigns.period),
      coupling: parse_int(params["coupling"], socket.assigns.coupling),
      flash_radius: parse_int(params["flash_radius"], socket.assigns.flash_radius),
      speed: parse_int(params["speed"], socket.assigns.speed),
      damping: parse_int(params["damping"], socket.assigns.damping)
    }

    socket =
      socket
      |> assign(updated)
      |> push_event("update-params", %{
        population: updated.population,
        period: updated.period,
        coupling: updated.coupling / 100.0,
        flashRadius: updated.flash_radius,
        speed: updated.speed,
        damping: updated.damping / 10.0
      })

    {:noreply, socket}
  end

  def handle_event("reset", _params, socket) do
    {:noreply, push_event(socket, "reset", %{})}
  end

  defp parse_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {n, _} -> n
      :error -> default
    end
  end

  defp parse_int(_, default), do: default
end
