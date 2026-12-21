def written(held):
    """What was held in each frame, as steps: _240 F4 _30 L8 ..."""
    out, was, n = [], None, 0
    for h in [*held, None]:
        if h == was:
            n += 1
        else:
            if was is not None:
                out.append(f"{was or '_'}{n}")
            was, n = h, 1
    return "\n".join(" ".join(out[i:i + 24]) for i in range(0, len(out), 24))
