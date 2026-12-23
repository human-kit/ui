---
'@human-kit/ui': patch
---

Fix a slider thumb that jumps under the finger. A finger takes the thumb at its edge as often as at its center. At the first move, the thumb went to the place where its center was under the pointer, thus a small move changed the value by the distance between the center and the finger. The thumb now keeps that distance during the drag. A press on the track is not different: the nearest thumb still goes to the pointer.
